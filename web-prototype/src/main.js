import { RoutePlanner, RouteGuide, guidanceText, pointAt, pathLength } from './game/RoutePlanner.js';
import { WorldMap } from './game/WorldMap.js';
// main.js - Central Game Coordinator & Three.js Engine
import * as THREE from 'three';
import { SoundManager } from './audio/SoundManager.js';
import { ModelFactory } from './models/ModelFactory.js';
import { CityGenerator } from './city/CityGenerator.js';
import { ScooterController } from './physics/ScooterController.js';
import { TrafficSystem } from './traffic/TrafficSystem.js';
import { BobaPhysics } from './cargo/BobaPhysics.js';
import { GameMode } from './game/GameMode.js';
import { UpgradeShop } from './game/UpgradeShop.js';
import { CountySystem, COUNTIES } from './game/CountySystem.js';
import { AchievementManager } from './game/AchievementManager.js';
import { TimeWeatherSystem } from './game/TimeWeatherSystem.js';
import { ArtDirection } from './game/ArtDirection.js';
import { NightLights } from './game/NightLights.js';
import { classicPlaceLights } from './game/PlaceLights.js';
import { WetRoad } from './game/WetRoad.js';
import { placeOuterLamps, outerLampSpots } from './city/OuterLamps.js';
import { createTree } from './models/StreetsceneModels.js';
import { createPotRowModel } from './models/SidewalkModels.js';
import { parkedRows, streetTrees, pavementPots, pavementPeople } from './city/OuterParking.js';
import { createBystandersModel } from './models/FestivalModels.js';
import { lotPlots, createLotModel, lotColliders } from './city/LotLife.js';
import { MRT_PIERS } from './models/MrtViaduct.js';
import { THSR_END, THSR_HALF_WIDTH, thsrPiers } from './models/ThsrViaduct.js';
import { OuterSignals } from './city/OuterSignals.js';
import { StreetLife } from './city/StreetLife.js';
import { NetworkManager } from './network/NetworkManager.js';
import { TaiwanSandboxSystem } from './game/TaiwanSandboxSystem.js';
import { TutorialGuide } from './game/TutorialGuide.js';
import { StoryDirector } from './game/StoryDirector.js';
import { ShiftManager, challengeLabel } from './game/ShiftManager.js';
import { Career, XP, unlockLevel } from './game/Career.js';
import { PostFX, POSTFX_LEVELS, POSTFX_LABELS, defaultPostFxLevel } from './game/PostFX.js';
import { cameraProfile, isTypingTarget, comboBadgeText, MAX_COMBO_BADGES, failTip, toastLook, fineKind, beaconColumnVisible, sideJobActive } from './game/RideFeedback.js';
import { DistanceCuller } from './game/DistanceCuller.js';
import { HudFocus, NoticeLane } from './game/HudFocus.js';
import { PoliceRadio } from './game/PoliceRadio.js';
import { StreetChatter } from './game/StreetChatter.js';
import { STATION, StationGate, buildStation, stationName, stationCollider, stationPlot, yardCollider } from './game/TrainStation.js';
import { CountyLandmark, LIFT_ZONE, LANDMARK_PLOT, COUNTY_TOWERS } from './models/CountyLandmarks.js';
import { DwellGate } from './game/DwellGate.js';
import { PhotoMode, photoFileName, photoMarkerTargets, lensName } from './game/PhotoMode.js';
import { PhotoAlbum, albumSpots, spotFramed, bestFramed, albumCaption, albumToast, ALBUM_REWARD, ALBUM_FULL_BONUS } from './game/PhotoAlbum.js';
import { TrainRide, TRAIN_RIDE_SECONDS, rideCaption } from './game/TrainRide.js';
import { pickErrand, errandQuestFields } from './game/StreetErrands.js';
import { ShopVisit, counterMenu, clerkPose, shopHint, shopLayout, CLERK_BOW_SECONDS } from './game/ShopVisit.js';
import { TEMPLE_LAYOUT, TEMPLE_GATE, drawFortune, fortuneWait, templeHint } from './game/TempleVisit.js';
import { buildTempleInterior, TEMPLE_ORIGIN } from './models/TempleInteriorModel.js';
import { buildShopInterior, SHOP_ORIGIN } from './models/ShopInteriorModel.js';
import { footInput } from './game/TaiwanSandboxSystem.js';
import { ObservationDeck, DECK_FOG_DENSITY, DECK_RISE_SECONDS, deckCaption } from './game/ObservationDeck.js';
import { RoadsideEvents, RoadsideView, roadsideToast } from './game/RoadsideEvents.js';
import { SHRINES, SHRINE_TIP, SHRINE_FULL_BONUS, ShrineHunt, buildShrines, shrineToast } from './game/HiddenShrines.js';
import { AdaptiveResolution } from './game/AdaptiveResolution.js';
import { flattenRigid } from './models/Flatten.js';
import { Occupancy, buildOuterDistricts, reserveGameplaySpots, OUTER_DISTRICTS } from './city/OuterDistricts.js';
import { applyCountyPlaces, countyPlaces, countyRoads, storyPlaces } from './game/CountyPlaces.js';
import { RealDistrictCity } from './city/real/RealDistrict.js';
import { RealTraffic, advanceRail } from './traffic/RealTraffic.js';
import { realMapChoice, loadRealMap, setupRealMapEntry, realMapList, leaveByTrain, takeArrival } from './city/real/RealMapMode.js';
import { signalPhase, crossedStopLine, eventSegment, movingActorSegments, redStopAhead, stepHookTurnWatch, hookTurnBoxesNear, zoneAt } from './city/real/RealMapData.js';
import { RealChase, ridingWrongWay } from './traffic/RealChase.js';

const RED_LIGHT_FINE = 600;
const HOOK_TURN_FINE = 300;
import { RIVAL_SPEAKER, shiftRemark, startBlurb, shopLine, favorReaction } from './game/StoryScript.js';
import { applyCountyFlavor } from './game/CountyFlavor.js';
import { relabelLandmarkSigns, ROADS, CIYOU_TEMPLE } from './city/ExplorationWorld.js';
import { batchStaticStreet, vertexLook } from './city/StreetLife.js';
import { OuterTraffic } from './traffic/OuterTraffic.js';
import { SolidBodies, VEHICLE_LISTS } from './physics/SolidBodies.js';
import { nearbyVehicles, signalsForRider } from './audio/Ambience.js';
import { drivenEngineId } from './audio/SoundManager.js';
import { VOLUME_CHANNELS } from './audio/AudioSettings.js';
import { RingRace, DistrictDiscovery, RING_CHECKPOINTS } from './game/OuterChallenges.js';
import { initPwa } from './pwa/pwa.js';

initPwa();

const RIDE_WARMUP_METRES = 30;
const RED_WAIT_RANGE = 30;

class GameApp {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.bobaCanvas = document.getElementById('boba-canvas');
    this.radarCanvas = document.getElementById('radar-canvas');

    // Subsystems
    this.sound = new SoundManager();
    this.factory = new ModelFactory();
    this.scene = null;
    this.camera = null;
    this.renderer = null;

    this.city = null;
    this.scooter = null;
    this.controller = null;
    this.traffic = null;
    this.boba = null;
    this.gameMode = null;
    this.shop = null;
    this.countySystem = null;
    this.achievementManager = null;
    this.timeWeather = null;

    // Camera modes
    this.cameraMode = 'chase'; // 'chase', 'hood'
    this.cameraMotion = 'dynamic';
    try { if (localStorage.getItem('formosa.cameraMotion') === 'comfort') this.cameraMotion = 'comfort'; } catch (_) {}
    this.cameraHeading = 0;
    this.cameraOffset = new THREE.Vector3(0, 2.4, -4.8);
    this.cameraLookOffset = new THREE.Vector3(0, 1.2, 3.5);
    this.cameraDistance = 5.6;
    this.cameraHeight = 3.0;
    this.cameraApexOffset = 0;
    this.cameraShakeTimer = 0;
    this.slowMoTimer = 0;
    this.cameraJolt = 0;

    // Timing
    this.lastFrameTime = performance.now();
    this.running = false;
    this.paused = false;
    this.selectedMode = 'delivery';

    // UI elements
    this.notices = new NoticeLane();
    this.ui = {
      targetName: document.getElementById('target-name'),
      targetDist: document.getElementById('target-dist'),
      timerDisplay: document.getElementById('timer-display'),
      timerCard: document.querySelector('.timer-card'),
      earningsDisplay: document.getElementById('earnings-display'),
      scoreDisplay: document.getElementById('score-display'),
      speedDisplay: document.getElementById('speed-display'),
      driftMeter: document.getElementById('drift-meter'),
      speedoSub: document.getElementById('speedo-sub'),
      gutterBadge: document.getElementById('gutter-badge'),
      wheelieBadge: document.getElementById('wheelie-badge'),
      nitroBadge: document.getElementById('nitro-badge'),
      wantedBadge: document.getElementById('wanted-badge'),
      liquidPct: document.getElementById('liquid-pct'),
      liquidBar: document.getElementById('liquid-bar'),
      sealPct: document.getElementById('seal-pct'),
      sealBar: document.getElementById('seal-bar'),
      bobaAlert: document.getElementById('boba-alert'),
      comboContainer: document.getElementById('combo-container'),
      chainMeter: document.getElementById('chain-meter'),
      chainMult: document.getElementById('chain-mult'),
      chainInfo: document.getElementById('chain-info'),
      chainBar: document.getElementById('chain-bar'),
      chainVignette: document.getElementById('chain-vignette'),
      startModal: document.getElementById('start-modal'),
      summaryModal: document.getElementById('summary-modal'),
      gameoverModal: document.getElementById('gameover-modal'),
      shopModal: document.getElementById('shop-modal'),
      btnStart: document.getElementById('btn-start-game'),
      btnNext: document.getElementById('btn-next-order'),
      btnRetry: document.getElementById('btn-retry'),
      btnHorn: document.getElementById('btn-horn'),
      btnCam: document.getElementById('btn-camera'),
      btnWeather: document.getElementById('btn-weather'),
      btnShop: document.getElementById('btn-shop'),
      btnCloseShop: document.getElementById('btn-close-shop'),
      btnMute: document.getElementById('btn-mute'),
      btnReset: document.getElementById('btn-reset'),
      btnHudQuit: document.getElementById('btn-hud-quit'),
      btnReturnMenu: document.getElementById('btn-return-menu'),
      btnQuitGame: document.getElementById('btn-quit-game'),
      btnSummaryQuit: document.getElementById('btn-summary-quit'),
      btnGameoverQuit: document.getElementById('btn-gameover-quit'),
      btnStartQuit: document.getElementById('btn-start-quit'),
      btnStartQuit2: document.getElementById('btn-start-quit-2'),
      modalExit: document.getElementById('exit-modal'),
      btnExitTryClose: document.getElementById('btn-exit-try-close'),
      btnExitCancel: document.getElementById('btn-exit-cancel'),
      exitCloseTip: document.getElementById('exit-close-tip'),
      visorOverlay: document.getElementById('visor-overlay'),
      speedlinesOverlay: document.getElementById('speedlines-overlay'),
      wiperArm: document.getElementById('wiper-arm'),
      screenFlash: document.getElementById('screen-flash'),
      fineToast: document.getElementById('fine-toast'),
      fineMsg: document.getElementById('fine-msg'),
      achievementToast: document.getElementById('achievement-toast'),
      achTitle: document.getElementById('ach-title'),
      achDesc: document.getElementById('ach-desc'),
      achPts: document.getElementById('ach-pts'),
      achIcon: document.querySelector('#achievement-toast .ach-icon'),
      shopCash: document.getElementById('shop-cash-display'),
      summaryRank: document.getElementById('summary-rank'),
      summaryStars: document.getElementById('summary-stars'),
      summaryLiquid: document.getElementById('summary-liquid'),
      summarySeal: document.getElementById('summary-seal'),
      summaryPay: document.getElementById('summary-pay'),
      summaryComment: document.getElementById('summary-comment'),
      goReason: document.getElementById('gameover-reason') || document.getElementById('go-reason'),
      goScore: document.getElementById('go-score'),
      goEarnings: document.getElementById('go-earnings'),
      countyPills: document.getElementById('county-pills'),
      countyBanner: document.getElementById('county-banner'),
      countyBannerName: document.getElementById('county-banner-name'),
      countyBannerTitle: document.getElementById('county-banner-title'),
      countyBannerTag: document.getElementById('county-banner-tag'),
      nitroBadge: document.getElementById('nitro-badge'),
      btnToggleTouch: document.getElementById('btn-toggle-touch'),
      touchControls: document.getElementById('touch-controls'),
      orderCardPopup: document.getElementById('order-card-popup'),
      orderCardCustomer: document.getElementById('order-card-customer'),
      orderCardCargo: document.getElementById('order-card-cargo'),
      orderCardBonus: document.getElementById('order-card-bonus'),
      orderCardNote: document.getElementById('order-card-note'),
      summaryNote: document.getElementById('summary-note'),
      // Multiplayer Hub UI elements
      mpModal: document.getElementById('multiplayer-modal'),
      btnOpenMp: document.getElementById('btn-open-multiplayer'),
      btnHudMp: document.getElementById('btn-hud-mp'),
      btnPauseMp: document.getElementById('btn-pause-mp'),
      mpCallsignInput: document.getElementById('mp-callsign-input'),
      mpBtnRandomName: document.getElementById('mp-btn-random-name'),
      tabBtnSchemeA: document.getElementById('tab-btn-scheme-a'),
      tabBtnSchemeB: document.getElementById('tab-btn-scheme-b'),
      tabPaneSchemeA: document.getElementById('tab-content-scheme-a'),
      tabPaneSchemeB: document.getElementById('tab-content-scheme-b'),
      mpBtnHostRoom: document.getElementById('mp-btn-host-room'),
      mpHostCodeDisplay: document.getElementById('mp-host-code-display'),
      mpCurrentRoomCode: document.getElementById('mp-current-room-code'),
      mpBtnCopyCode: document.getElementById('mp-btn-copy-code'),
      mpInputJoinCode: document.getElementById('mp-input-join-code'),
      mpBtnJoinRoom: document.getElementById('mp-btn-join-room'),
      mpWsUrlInput: document.getElementById('mp-ws-url-input'),
      mpBtnConnectWs: document.getElementById('mp-btn-connect-ws'),
      mpStatusBadge: document.getElementById('mp-status-badge'),
      mpStatusDot: document.getElementById('mp-status-dot'),
      mpStatusText: document.getElementById('mp-status-text'),
      mpRacersCount: document.getElementById('mp-racers-count'),
      mpRacersList: document.getElementById('mp-racers-list'),
      mpBtnStartDriving: document.getElementById('mp-btn-start-driving'),
      mpBtnDisconnect: document.getElementById('mp-btn-disconnect'),
      mpBtnCloseModal: document.getElementById('mp-btn-close-modal')
    };

    this.init();
  }

  init() {
    const loader = this.initLoadingScreen();
    // Yield to the browser between heavy steps so the loading screen can paint
    // and its progress reflects real work instead of freezing at 0%.
    const nextFrame = () => new Promise((resolve) => {
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(resolve, 0));
      else setTimeout(resolve, 0);
    });

    this.ready = (async () => {
      await nextFrame();
      this.setupThree();
      loader?.reach(25);
      await nextFrame();
      this.realMapData = await loadRealMap(realMapChoice());
      this.setupWorld();
      setupRealMapEntry(this.cityData);
      loader?.reach(60);
      await nextFrame();
      this.setupUIEvents();
      this.setupMultiplayerUIEvents();
      this.onResize();
      this.updateCamera(1);
      this.updateHUD();
      loader?.reach(80);
      await nextFrame();
      // Pre-compile shaders so the first gameplay frame doesn't hitch
      try { this.renderer.compile(this.scene, this.camera); } catch (_) {}
      // Created after compile so every shader is warmed up before anything is culled.
      this.culler = new DistanceCuller(this.scene, this.camera, {
        exclude: [this.scooter, this.controller.particleGroup, this.boba.particleGroup]
      });
      this.culler.collect();
      loader?.reach(95);
      window.addEventListener('resize', () => this.onResize());
      loader?.complete();
    })();
    return this.ready;
  }

  initLoadingScreen() {
    const loader = document.getElementById('game-loader');
    if (!loader) return;

    const tipHeader = document.getElementById('loader-tip-header');
    const tipText = document.getElementById('loader-tip-text');
    const stageTitle = document.getElementById('loader-stage-title');
    const stageEn = document.getElementById('loader-stage-en');
    const pctDisplay = document.getElementById('loader-pct-display');
    const barFill = document.getElementById('loader-bar-fill');

    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (cb) => setTimeout(cb, 16);

    // Trigger progressive background unblurring
    raf(() => {
      loader.classList.add('sharpen');
    });

    const TIPS = [
      { header: '—— 臺北外送小知識', text: '夜市晚上七點以後最熱鬧：雞排、臭豆腐、珍珠奶茶。' },
      { header: '—— 駕駛守則', text: '在臺北騎車記得兩段式左轉，待轉區是外送員的第二個家。' },
      { header: '—— 都市傳說', text: '打右方向燈卻突然左轉的阿嬤，是臺北街道最神秘的傳說。' },
      { header: '—— 外送秘技', text: '外送大箱一定要放杯架，顛簸晃動會導致封膜破損與奶茶灑落！' },
      { header: '—— 交通路況', text: '台北橋「機車瀑布」尖峰時刻每分鐘湧入數百輛機車，務必保持安全車距。' },
      { header: '—— 狂飆警報', text: '按 [W / ↑] 或觸控油門起步，在車陣中穿梭狂飆送出熱騰騰的訂單！' },
      { header: '—— 跑單技巧', text: '按下 [H] 或喇叭按鈕可以鳴笛驚退突發違規三寶，但過度按喇叭會增加違規關注度。' },
      { header: '—— 店家指引', text: '找到黃色驚嘆號或 Cousin Ming「明」接取新委託，解鎖專屬外送神車！' }
    ];

    const STAGES = [
      { minPct: 0, title: '調校聲音環境', en: 'Tuning 3D soundscape' },
      { minPct: 25, title: '生成街道與騎樓', en: 'Building city grid & arcades' },
      { minPct: 50, title: '喚醒車流與三寶阿嬤', en: 'Simulating traffic swarm & grandmas' },
      { minPct: 75, title: '沖泡封膜黑糖珍珠奶茶', en: 'Sealing fresh brown sugar boba' },
      { minPct: 95, title: '發動引擎！準備狂飆', en: 'Ready to Rush!' }
    ];

    let tipIndex = 0;
    const tipInterval = setInterval(() => {
      if (!loader.parentNode || loader.classList.contains('fade-out')) {
        clearInterval(tipInterval);
        return;
      }
      tipIndex = (tipIndex + 1) % TIPS.length;
      if (tipText) {
        tipText.style.opacity = '0';
        setTimeout(() => {
          if (tipHeader) tipHeader.innerText = TIPS[tipIndex].header;
          tipText.innerText = TIPS[tipIndex].text;
          tipText.style.opacity = '1';
        }, 200);
      }
    }, 2400);

    let progress = 0;      // displayed value
    let target = 8;        // real-work floor reported by init()
    let ready = false;     // init() finished
    let finished = false;
    const MIN_SHOW_MS = 1800; // keep the cinematic screen up briefly even on fast machines
    const shownAt = Date.now();

    const renderStage = () => {
      const shown = Math.floor(progress);
      if (barFill) barFill.style.width = `${shown}%`;
      if (pctDisplay) pctDisplay.innerText = `${shown}%`;
      loader.setAttribute('aria-valuenow', String(shown));
      for (let i = STAGES.length - 1; i >= 0; i--) {
        if (shown >= STAGES[i].minPct) {
          if (stageTitle && stageTitle.innerText !== STAGES[i].title) stageTitle.innerText = STAGES[i].title;
          if (stageEn && stageEn.innerText !== STAGES[i].en) stageEn.innerText = STAGES[i].en;
          break;
        }
      }
    };

    const finishLoading = () => {
      if (finished) return;
      finished = true;
      clearInterval(tipInterval);
      progress = 100;
      renderStage();
      setTimeout(() => {
        loader.classList.add('fade-out');
        setTimeout(() => { loader.style.display = 'none'; }, 650);
      }, 350);
    };

    let lastTs = null;
    const updateLoader = (now) => {
      if (finished) return;
      const ts = typeof now === 'number' ? now : Date.now();
      const dt = lastTs === null ? 16 : Math.min(100, ts - lastTs);
      lastTs = ts;
      // Ease toward the real floor; once ready, sweep to 100 respecting the minimum show time
      const goal = ready ? 100 : target;
      const speed = ready ? 0.09 : 0.035; // % per ms
      progress = Math.min(goal, progress + speed * dt);
      renderStage();
      if (ready && progress >= 100 && Date.now() - shownAt >= MIN_SHOW_MS) {
        finishLoading();
        return;
      }
      raf(updateLoader);
    };
    raf(updateLoader);

    // Fast-forward skip on click/tap/keypress once the world is actually ready
    const skipHandler = () => { if (ready && !finished) finishLoading(); };
    loader.addEventListener('click', skipHandler);
    window.addEventListener('keydown', skipHandler);

    return {
      reach: (pct) => { target = Math.max(target, Math.min(99, pct)); },
      complete: () => { ready = true; }
    };
  }

  setupThree() {
    // 1. Scene with atmospheric dusk / night fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f1420);
    this.scene.fog = new THREE.FogExp2(0x0f1420, 0.008);

    // 2. Camera
    // Far enough to see the county landmark's lights from the other end of the map;
    // everything else is culled by fog distance (DistanceCuller), so this costs nothing.
    this.camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 1400);

    // 3. Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    let autoRes = true;
    try { autoRes = localStorage.getItem('formosa.autoRes') !== 'off'; } catch (_) {}
    this.adaptiveRes = new AdaptiveResolution(window.devicePixelRatio, { enabled: autoRes });
    this.renderer.setPixelRatio(this.adaptiveRes.ratio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    // 4. Lighting (Dusk with colorful street neon ambience)
    this.ambient = new THREE.AmbientLight(0x8899aa, 0.6);
    this.scene.add(this.ambient);

    this.dirLight = new THREE.DirectionalLight(0xffeedd, 1.2);
    this.dirLight.position.set(40, 60, -30);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    this.dirLight.shadow.camera.near = 10;
    this.dirLight.shadow.camera.far = 180;
    this.dirLight.shadow.camera.left = -32;
    this.dirLight.shadow.camera.right = 32;
    this.dirLight.shadow.camera.top = 42;
    this.dirLight.shadow.camera.bottom = -42;
    this.dirLight.shadow.normalBias = 0.035;
    this.dirLight.shadow.bias = -0.00015;
    this.scene.add(this.dirLight.target);
    this.scene.add(this.dirLight);
    this.artDirection = new ArtDirection(this.scene, this.renderer);
    this.postFx = new PostFX(this.renderer, this.scene, this.camera);
    let savedFx = null;
    try { savedFx = localStorage.getItem('formosa.postfx'); } catch (_) {}
    this.postFx.setLevel(savedFx || defaultPostFxLevel());

    // Colored accent point lights for neon alley glow
    [-70, 0, 70].forEach(z => {
      const neonLightL = new THREE.PointLight(0xff1744, 1.5, 35);
      neonLightL.position.set(-10, 5, z);
      this.scene.add(neonLightL);

      const neonLightR = new THREE.PointLight(0x00e5ff, 1.5, 35);
      neonLightR.position.set(10, 5, z);
      this.scene.add(neonLightR);
    });
  }

  // Traffic props are built from hundreds of tiny parts, each its own draw call.
  // Merge the rigid ones per material; parts the game moves keep their own mesh.
  flattenTrafficModels() {
    let merged = 0;
    // Plain paints that differ only in colour or finish share one mesh per prop.
    const look = vertexLook(Object.values(this.factory.materials));
    for (const value of Object.values(this.traffic)) {
      if (!Array.isArray(value)) continue;
      for (const entry of value) {
        const root = entry?.mesh?.isObject3D ? entry.mesh : entry?.isObject3D ? entry : null;
        if (!root || root.parent !== this.scene) continue;
        const keep = entry === root ? [] : Object.values(entry).flat(2).filter(v => v?.isObject3D && v !== root);
        // Commuter scooters reuse the player model but only ever slide along the road.
        merged += flattenRigid(root, keep, { wholeBody: value === this.traffic.commuterScooters, look });
      }
    }
    this.flattenedMeshCount = merged;
  }

  // Fill the empty outer blocks once traffic props exist, so nothing is built on top of them.
  buildOuterDistricts() {
    const occupancy = new Occupancy();
    occupancy.markScene(this.scene, new Set([this.scooter, this.controller.particleGroup, this.boba.particleGroup]));
    // What physically stands, before the wide rings reserved round gameplay points are added.
    const built = new Occupancy();
    built.cells.set(occupancy.cells);
    reserveGameplaySpots(occupancy, this.cityData);
    for (const s of SHRINES) occupancy.mark(s.x - 2, s.x + 2, s.z - 2, s.z + 2);
    // County landmark tower and train station: solid, and their plots stay clear.
    this.landmark = new CountyLandmark(this.scene);
    this.landmark.setCounty(this.countySystem?.currentCounty?.id || 'TAIPEI');
    this.station = buildStation(this.scene, this.factory, countyPlaces(this.countySystem?.currentCounty?.id).city);
    this.stationGate = new StationGate();
    this.liftGate = new DwellGate(LIFT_ZONE);
    this.deck = new ObservationDeck();
    // The Mazu temple's hall can be walked into: stop on the ring in front of its doors.
    this.templeGate = new DwellGate(TEMPLE_GATE);
    const ring = new THREE.Mesh(new THREE.RingGeometry(TEMPLE_GATE.r - 0.28, TEMPLE_GATE.r, 40), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.85, depthWrite: false }));
    ring.name = 'temple-gate-ring';
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(TEMPLE_GATE.x, 0.33, TEMPLE_GATE.z);
    this.scene.add(ring);
    occupancy.mark(LIFT_ZONE.x - LIFT_ZONE.r - 1, LIFT_ZONE.x + LIFT_ZONE.r + 6, LIFT_ZONE.z - LIFT_ZONE.r - 1, LIFT_ZONE.z + LIFT_ZONE.r + 1);
    for (const c of [this.landmark.collider, stationCollider(), yardCollider()]) {
      this.cityData.colliders.push(c);
      occupancy.mark(c.minX - 3, c.maxX + 3, c.minZ - 3, c.maxZ + 3);
    }
    const plot = stationPlot();
    occupancy.mark(plot.minX, plot.maxX, plot.minZ, plot.maxZ);
    const outerLamps = placeOuterLamps(this.scene, this.factory, occupancy);
    // The high-speed line keeps its own corridor: no house is built under the deck, and the piers are solid.
    for (const v of this.traffic?.thsrViaducts || []) {
      occupancy.mark(-THSR_END, THSR_END, v.pos.z - THSR_HALF_WIDTH - 0.6, v.pos.z + THSR_HALF_WIDTH + 0.6);
      for (const px of thsrPiers()) this.cityData.colliders.push({ minX: v.pos.x + px - 1.25, maxX: v.pos.x + px + 1.25, minZ: v.pos.z - 1.7, maxZ: v.pos.z + 1.7, type: 'box' });
    }
    const { roots, buildings, parks } = buildOuterDistricts(this.scene, this.factory, this.cityData.colliders, occupancy);
    roots.push(outerLamps);
    this.outerDistrictStats = { buildings, parks: parks.length };
    // Parked scooters along the outer pavements, skipping buildings, stalls and other roadside events.
    // (The full occupancy map is too strict here: overhead wires claim the whole pavement under them.)
    const taken = new Occupancy();
    for (const c of this.cityData.colliders) taken.mark(c.minX, c.maxX, c.minZ, c.maxZ);
    for (const list of Object.values(this.traffic || {})) {
      if (!Array.isArray(list)) continue;
      for (const it of list) {
        const [hx, hz] = it?.clearHalf || [3.5, 3.5];
        // Both the trigger point (in the lane) and the model itself (behind the kerb).
        for (const p of [it?.pos, it?.mesh?.position]) if (p?.isVector3) taken.mark(p.x - hx, p.x + hx, p.z - hz, p.z + hz);
      }
    }
    for (const [x, z] of outerLampSpots()) taken.mark(x - 2.5, x + 2.5, z - 2.5, z + 2.5);
    // The metro piers stand on the pavement: solid, and nothing is planted against them.
    for (const v of this.traffic?.mrtViaducts || []) {
      for (const px of MRT_PIERS) {
        const x = v.pos.x + px, z = v.pos.z;
        taken.mark(x - 1.6, x + 1.6, z - 1.6, z + 1.6);
        this.cityData.colliders.push({ minX: x - 0.75, maxX: x + 0.75, minZ: z - 0.85, maxZ: z + 0.85, type: 'box' });
      }
    }
    taken.mark(...CIYOU_TEMPLE.forecourt); // nothing grows under the temple gate
    // Street trees on the wide outer roads and pot plants along the narrower ones; both join the static batches.
    const greenery = new THREE.Group();
    greenery.name = 'outer-greenery';
    let trees = 0, pots = 0;
    for (const t of streetTrees(ROADS)) {
      if (!taken.free(t.x - 0.7, t.x + 0.7, t.z - 0.7, t.z + 0.7)) continue;
      const tree = createTree({ seed: t.seed, kind: t.seed % 7 === 0 ? 'camphor' : 'banyan', ground: 0.1, detail: 0 });
      tree.scale.setScalar(0.8 + (t.seed % 100) / 320);
      tree.position.set(t.x, 0, t.z);
      greenery.add(tree);
      taken.mark(t.x - 1.1, t.x + 1.1, t.z - 1.1, t.z + 1.1);
      trees++;
    }
    for (const p of pavementPots(ROADS)) {
      if (!taken.free(p.x - 0.8, p.x + 0.8, p.z - 0.8, p.z + 0.8)) continue;
      const cluster = createPotRowModel(++pots * 7 + 3);
      cluster.position.set(p.x, 0.1, p.z);
      cluster.rotation.y = p.yaw;
      greenery.add(cluster);
    }
    let people = 0;
    for (const p of pavementPeople(ROADS)) {
      if (!taken.free(p.x - 0.8, p.x + 0.8, p.z - 0.8, p.z + 0.8)) continue;
      const group = createBystandersModel(p.seed);
      group.position.set(p.x, 0.06, p.z);
      group.rotation.y = p.yaw;
      greenery.add(group);
      taken.mark(p.x - 0.9, p.x + 0.9, p.z - 0.9, p.z + 0.9);
      people++;
    }
    // Car parks, hoarded plots and weedy land on lots that are still empty behind the pavements.
    // The main occupancy map also holds the wide rings reserved round gameplay points, which is where
    // most of the empty land is. Lots only need the ground to be physically clear: `built` (the scene as
    // it stood before the outer districts) plus `taken` (every collider, so every outer building).
    built.mark(-263, -223, -442, 442); // river and promenade
    for (const s of SHRINES) built.mark(s.x - 3, s.x + 3, s.z - 3, s.z + 3);
    built.mark(plot.minX, plot.maxX, plot.minZ, plot.maxZ);
    built.mark(LIFT_ZONE.x - LIFT_ZONE.r - 1, LIFT_ZONE.x + LIFT_ZONE.r + 6, LIFT_ZONE.z - LIFT_ZONE.r - 1, LIFT_ZONE.z + LIFT_ZONE.r + 1);
    for (const p of parks) if (p && p.minX !== undefined) built.mark(p.minX, p.maxX, p.minZ, p.maxZ);
    // `taken` keeps 3.5 m clear round every roadside stall, which would rule out the land behind them.
    // Lots sit further back, so they only keep off the stalls themselves (and off any marked forecourt).
    const solid = new Occupancy();
    for (const c of this.cityData.colliders) solid.mark(c.minX, c.maxX, c.minZ, c.maxZ);
    for (const list of Object.values(this.traffic || {})) {
      if (!Array.isArray(list)) continue;
      for (const it of list) {
        const [hx, hz] = it?.clearHalf || [1.6, 1.6];
        for (const p of [it?.pos, it?.mesh?.position]) if (p?.isVector3) solid.mark(p.x - hx, p.x + hx, p.z - hz, p.z + hz);
      }
    }
    solid.mark(...CIYOU_TEMPLE.forecourt);
    const lots = { parking: 0, fenced: 0, weedy: 0, blocked: 0 };
    // Full-size plots first, then narrow weedy ones (nothing solid) for the gaps a house was skipped in.
    const sites = [...lotPlots(ROADS), ...lotPlots(ROADS, { seed: 1220, w: 7.6, d: 9, kinds: ['weedy'] })];
    for (const site of sites) {
      const area = [site.minX - 0.9, site.maxX + 0.9, site.minZ - 0.9, site.maxZ + 0.9];
      if (!built.free(site.minX, site.maxX, site.minZ, site.maxZ) || !solid.free(...area)) { lots.blocked++; continue; }
      const lot = createLotModel(this.factory, site.kind, site.seed, site.w, site.d);
      lot.position.set(site.x, 0, site.z);
      lot.rotation.y = site.yaw;
      greenery.add(lot);
      built.mark(...area);
      solid.mark(...area);
      this.cityData.colliders.push(...lotColliders(site, lot.userData.solids));
      lots[site.kind]++;
    }
    // Signals at the outer junctions (scenery only), skipping junctions a landmark stands on.
    this.outerSignals = new OuterSignals(this.factory, ROADS, j => !this.cityData.colliders.some(c =>
      c.type === 'wall' && c.maxX > j.x - j.halfMain && c.minX < j.x + j.halfMain && c.maxZ > j.z - j.halfCross && c.minZ < j.z + j.halfCross));
    for (const group of this.outerSignals.groups) { this.scene.add(group); roots.push(group); }
    for (const mesh of this.outerSignals.faces) this.scene.add(mesh);
    this.outerDistrictStats.outerSignals = this.outerSignals.count;
    this.scene.add(greenery);
    roots.push(greenery);
    batchStaticStreet(this.scene, roots, Object.values(this.factory.materials));
    Object.assign(this.outerDistrictStats, { streetTrees: trees, potClusters: pots, bystanderGroups: people, lots });
    const rows = parkedRows(ROADS).filter(p => taken.free(p.x - 0.5, p.x + 0.5, p.z - 0.5, p.z + 0.5));
    this.city?.dressing?.addParkedRows?.(rows);
    this.outerDistrictStats.parkedScooters = rows.length;
    this.cityData.parks = parks;
    // Every solid building (hand-built core and new outer blocks) for the maps.
    this.cityData.footprints = this.cityData.colliders
      .filter(c => c.type === 'wall' && c.maxX - c.minX < 60 && c.maxZ - c.minZ < 60)
      .map(c => ({ ...c, x: (c.minX + c.maxX) / 2, z: (c.minZ + c.maxZ) / 2 }));
  }

  // Bolts, bulbs and chopsticks cast shadows a few pixels wide but each costs a
  // full extra draw in the shadow pass. The player's scooter keeps all of its own.
  trimTinyShadowCasters() {
    const sphere = new THREE.Sphere(), scale = new THREE.Vector3();
    this.scene.updateMatrixWorld(true);
    let trimmed = 0;
    this.scene.traverse(o => {
      if (!o.isMesh || !o.castShadow || o.isInstancedMesh) return;
      for (let p = o; p; p = p.parent) if (p === this.scooter) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      o.matrixWorld.decompose(sphere.center, new THREE.Quaternion(), scale);
      if (o.geometry.boundingSphere.radius * Math.max(scale.x, scale.y, scale.z) < 0.2) { o.castShadow = false; trimmed++; }
    });
    this.trimmedShadowCasters = trimmed;
  }

  applyPixelRatio(ratio) {
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.postFx?.setPixelRatio(ratio);
    this.postFx?.setSize(window.innerWidth, window.innerHeight);
    this.refreshPauseQuickButtons?.();
  }

  // Real-street signals: advance the lights and catch the rider running a red.
  // The first one each shift is a warning, so a newcomer learns before paying.
  updateRealSignals(dt) {
    this.city.updateSignals(dt);
    const onFoot = this.taiwanSandbox?.playerMode === 'on_foot';
    const p = this.controller.position, last = this.signalLastPos;
    this.signalLastPos = { x: p.x, z: p.z };
    this.redLightCooldown = Math.max(0, (this.redLightCooldown || 0) - dt);
    if (!onFoot && this.gameMode.state === 'DELIVERING') this.checkHookTurn(dt, last);
    if (onFoot || !last || this.redLightCooldown > 0 || this.gameMode.state !== 'DELIVERING' || Math.abs(this.controller.getSpeedKmH()) < 8) return;
    for (const stop of this.cityData.signalStops) {
      if (Math.abs(stop.x - p.x) + Math.abs(stop.z - p.z) > 40) continue;
      // A light that only just turned red is let off.
      if (stop.state !== 'RED' || signalPhase(stop, this.city.signalTime - 1.2).state !== 'RED') continue;
      if (!crossedStopLine(stop, last.x, last.z, p.x, p.z)) continue;
      this.redLightCooldown = 6;
      this.redLightsRun = (this.redLightsRun || 0) + 1;
      this.sound?.playPoliceWhistle?.();
      if (this.redLightsRun === 1) this.showOuterToast(`🚦 闖紅燈！這次先警告，下次罰 $${RED_LIGHT_FINE}`);
      else { this.traffic.onFineEvent?.('【科技執法：闖紅燈】', RED_LIGHT_FINE); this.traffic.addWantedHeat(1); }
      break;
    }
  }

  // Real districts: the camera at a junction with waiting boxes catches a left
  // turn made in one go (see stepHookTurnWatch). The first one each shift is a
  // warning; Kaohsiung lets riders turn left directly.
  checkHookTurn(dt, last) {
    const c = this.controller;
    const caught = stepHookTurnWatch(this.hookTurnWatch ||= {}, {
      stops: this.cityData.signalStops || [], boxes: this.cityData.hookTurnBoxes || [],
      last, pos: c.position, heading: c.heading, kmh: Math.abs(c.getSpeedKmH()), dt
    });
    if (!caught || c.isCrashed || this.countySystem?.currentCounty?.id === 'KAOHSIUNG') return;
    if (c.isPlateHidden) { this.traffic.triggerCombo('【極限鬼切免待轉・翹孤輪遮牌】！', 1200); return; }
    this.hookTurnsCut = (this.hookTurnsCut || 0) + 1;
    this.sound?.playCameraShutter?.();
    if (this.hookTurnsCut === 1) { this.showOuterToast(`📸 這個路口要兩段式左轉！這次先警告，下次罰 $${HOOK_TURN_FINE}`); return; }
    this.traffic.onScreenFlash?.();
    this.traffic.onFineEvent?.('【科技執法：未依兩段式左轉】', HOOK_TURN_FINE);
    this.traffic.addWantedHeat(1);
  }

  // Where the route's next turn is a left at a junction with waiting boxes:
  // metres to it, else null.
  hookTurnAhead(range = 70) {
    const guide = this.routeGuide, turn = guide?.turn;
    if (!this.cityData.real || !guide?.path || turn?.side !== 'left' || turn.dist > range) return null;
    if (this.countySystem?.currentCounty?.id === 'KAOHSIUNG') return null;
    const at = pointAt(guide.path, guide.s + turn.dist), after = pointAt(guide.path, guide.s + turn.dist + 12);
    return hookTurnBoxesNear(this.cityData.hookTurnBoxes || [], at.x, at.z, 30, after.angle).length ? turn.dist : null;
  }

  // Police on real streets: riding against a one-way street draws their
  // attention (one notice, then heat every few seconds while it goes on).
  updateRealPolice(dt) {
    if (!this.traffic.realChase) {
      const index = this.cityData.roadIndex;
      this.traffic.useRealPolice(new RealChase({
        plan: (from, to) => this.streetPlanner().plan(from, to),
        nearestRoad: (x, z) => index.nearest(x, z, 40),
        isRoad: this.cityData.isRoad
      }));
    }
    const onFoot = this.taiwanSandbox?.playerMode === 'on_foot';
    const c = this.controller, p = c.position;
    const near = onFoot ? null : this.cityData.roadIndex.nearest(p.x, p.z, 12);
    const wrong = !!near && this.gameMode.state === 'DELIVERING'
      && ridingWrongWay({ dx: near.dx, dz: near.dz, dist: near.dist, half: near.road.w / 2, oneway: near.road.oneway }, c.heading, Math.abs(c.getSpeedKmH()));
    this.wrongWayTime = wrong ? (this.wrongWayTime || 0) + dt : 0;
    if (this.wrongWayTime > 2.5) {
      this.wrongWayTime = -6; // a few seconds to turn round before it counts again
      this.showOuterToast('⛔ 逆向行駛！警察注意到你了');
      this.traffic.addWantedHeat(1);
    }
  }

  // Hidden shrines and police dispatcher lines: both only speak up when something happens.
  updateShrinesAndRadio(dt) {
    const onFoot = this.taiwanSandbox?.playerMode === 'on_foot';
    const pos = onFoot ? this.taiwanSandbox.footPos : this.controller.position;
    const shrine = this.shrineHunt?.visit(pos);
    if (shrine) {
      this.shrines.markFound(shrine.id);
      this.gameMode.totalEarnings += SHRINE_TIP + (this.shrineHunt.complete ? SHRINE_FULL_BONUS : 0);
      (this.sound?.playShrineFound || this.sound?.playAppNotification)?.call(this.sound);
      this.audioZonesSet = false; // the found shrine stops calling
      this.showOuterToast(shrineToast(this.shrineHunt));
    }
    const t = this.traffic;
    this.policeRadio?.update(dt, {
      active: !!t?.pursuitActive,
      losing: (t?.pursuitLoseSightTimer || 0) > 1.5,
      outcome: t?.pursuitOutcome,
      road: this.getCurrentRoadName(pos.x, pos.z).name,
      x: pos.x, z: pos.z,
      muted: !!this.story?.calling
    });

    // Real district: one pointer the first time the rider comes near the lift ring.
    if (this.deckSite && !this.deckHintShown && Math.hypot(pos.x - this.deckSite.lift.x, pos.z - this.deckSite.lift.z) < 40) {
      this.deckHintShown = true;
      this.showOuterToast(`🏙️ ${this.deckSite.name}。停在藍色圓圈可以上觀景台`);
    }
    const hello = this.landmark?.update(dt, pos);
    if (hello) this.showOuterToast(`${hello}。停在藍色圓圈可以上觀景台`);
    // One-time pointer the first time the rider comes near the station.
    if (this.realStation && !this.stationHintShown && Math.hypot(pos.x - this.realStation.board.x, pos.z - this.realStation.board.z) < 40) {
      this.stationHintShown = true;
      this.showOuterToast(`🚉 ${this.cityData.name}車站：停在黃色圓圈上，可以搭車去原本城市的各縣市`);
    }
    if (this.station && !this.stationHintShown && Math.hypot(pos.x - STATION.board.x, pos.z - STATION.board.z) < 45) {
      this.stationHintShown = true;
      let seen = false;
      try { seen = localStorage.getItem('formosa.hint.station') === '1'; localStorage.setItem('formosa.hint.station', '1'); } catch (_) {}
      if (!seen) this.showOuterToast('🚉 火車站：停在黃色圓圈上，可以搭車去別的縣市');
    }

    const speedKmh = onFoot ? 0 : Math.abs(this.controller.getSpeedKmH());
    const prologue = !!this.taiwanSandbox?.prologueActive;
    if (!prologue && this.stationGate?.update(dt, pos, speedKmh)) this.openStationDialog();
    if (!prologue && this.liftGate?.update(dt, pos, speedKmh)) this.openDeck();
    if (!prologue && this.templeGate?.update(dt, pos, speedKmh)) this.enterTemple();
    if (this.templeGate && !this.templeHintShown && Math.hypot(pos.x - TEMPLE_GATE.x, pos.z - TEMPLE_GATE.z) < 26) {
      this.templeHintShown = true;
      let seen = false;
      try { seen = localStorage.getItem('formosa.hint.temple') === '1'; localStorage.setItem('formosa.hint.temple', '1'); } catch (_) {}
      if (!seen) this.showOuterToast('🛕 慈祐宮：停在廟門前的黃色圓圈上，可以走進去拜拜、求籤');
    }

    if (speedKmh <= this.streetChatter.maxSpeedKmh) {
      const people = (t?.pedestrians || []).map(p => p.pos);
      const ot = this.outerTraffic;
      for (const w of ot?.walkers || []) {
        if (!ot.walkerPoint) { people.push({ x: w.x, z: w.z }); continue; } // real streets keep walker positions directly
        const [x, z] = ot.walkerPoint(w.loop, w.t); people.push({ x, z });
      }
      const mode = this.timeWeather?.currentMode;
      this.streetChatter.update(dt, {
        pos, speedKmh, people,
        busy: prologue || !!this.story?.calling || !!t?.pursuitActive || (this.tutorial?.subtitleTimer || 0) > 0,
        county: this.countySystem?.currentCounty?.id, rain: !!mode?.rain, night: !!mode?.night
      });
    }
  }

  // Someone waving from the kerb: optional, and never while another job has the rider's attention.
  updateRoadside(dt) {
    if (!this.roadside) return;
    const sb = this.taiwanSandbox, onFoot = sb?.playerMode === 'on_foot';
    const pos = onFoot ? sb.footPos : this.controller.position;
    const type = this.gameMode.orderType?.id;
    const busy = !!sb?.prologueActive || sideJobActive(sb) || !!this.traffic?.pursuitActive || !!this.ringRace?.active
      || !!this.story?.calling || !!this.gameMode.rival || type === 'rush' || !this.tutorial?.completed.has('deliver');
    this.roadside.update(dt, {
      pos, heading: onFoot ? sb.footHeading : this.controller.heading,
      speedKmh: onFoot ? 0 : Math.abs(this.controller.getSpeedKmH()), busy
    });
    this.roadsideView.update(dt, this.roadside.event);
  }

  onRoadsideEvent(type, e) {
    const k = e.kind, v = this.roadsideView;
    if (type === 'spawn') v.show(e);
    else if (type === 'hail') this.tutorial?.say(k.who, k.hail, 4);
    else if (type === 'bolt') this.showOuterToast('🐔 追上那隻雞！騎到牠旁邊就抓到了');
    else if (type === 'carry') {
      v.showDrop(e);
      this.sound?.playAppNotification?.();
      this.tutorial?.say(k.who, k.ask, 4);
      this.showOuterToast(`${k.icon} 送去給${k.to}：${Math.round(e.meters / 10) * 10} 公尺，跟著雷達黃點`);
    }
    else if (type === 'hurry') this.showFineToast(`${k.icon} ${k.to}還在等，剩 ${Math.ceil(e.left)} 秒`, 'warn');
    else {
      v.hide();
      // After a carry it is the person at the drop who speaks.
      const who = e.state === 'carry' ? k.to : k.who;
      if (type === 'done') {
        this.gameMode.totalEarnings += k.reward;
        this.sound?.playAppNotification?.();
        this.tutorial?.say(who, k.thanks, 3.5);
        this.showFineToast(roadsideToast(k, this.roadside.helped), 'reward');
      } else if (type === 'lost') this.tutorial?.say(who, k.lost, 3.5);
    }
  }

  // Places worth finding, for the world map (not the riding HUD).
  // Street errands on a real district: one stranger with a small job at a time,
  // somewhere in the lanes; done or missed, the next one turns up elsewhere.
  // They open once Ming's first run is done, like the other side jobs.
  initStreetErrands(routeLength) {
    const spots = this.cityData.errandSpots || [], sandbox = this.taiwanSandbox;
    let n = Math.floor(Math.random() * 1000);
    const first = pickErrand(spots, this.cityData.bobaShop, n, routeLength);
    if (!first) return;
    const quest = sandbox.addErrandQuest({ requires: 'ming_tea' });
    const offer = (e) => { Object.assign(quest, errandQuestFields(e)); sandbox.moveQuest(quest, e.giver, e.target); this.streetErrand = e; };
    offer(first);
    this.errandsDone = 0;
    sandbox.onErrandEnd = (q, won) => {
      if (won) this.errandsDone++;
      const next = pickErrand(spots, this.controller.position, ++n, routeLength);
      if (next) offer(next);
    };
    this.errandQuest = quest;
  }

  mapPois() {
    if (this.cityData?.real) return [
      ...(this.errandQuest && !this.taiwanSandbox.questLocked(this.errandQuest) && !this.taiwanSandbox.activeQuest ? [{ x: this.errandQuest.pos.x, z: this.errandQuest.pos.z, icon: '📦', label: `街頭委託：${this.errandQuest.npcName}` }] : []),
      ...(this.realStation ? [{ x: this.realStation.x, z: this.realStation.z, icon: '🚉', label: `${this.cityData.name}車站` }] : []),
      ...(this.deckSite ? [{ x: this.deckSite.lift.x, z: this.deckSite.lift.z, icon: '🏙️', label: `${this.deckSite.name}觀景台` }] : [])
    ];
    if (!this.station || !this.landmark) return [];
    const county = this.countySystem?.currentCounty?.id;
    return [
      { x: STATION.x, z: STATION.z, icon: '🚉', label: `${countyPlaces(county).city}車站` },
      { x: LANDMARK_PLOT.x, z: LANDMARK_PLOT.z, icon: '🏙️', label: `${(COUNTY_TOWERS[county] || COUNTY_TOWERS.TAIPEI).name}觀景台` }
    ];
  }

  // Shrines the player has already found, for the area map (hidden ones stay hidden).
  mapShrines() {
    if (!this.shrineHunt) return null;
    return { found: this.shrineHunt.foundShrines(), count: this.shrineHunt.count, total: this.shrineHunt.total };
  }

  // Same as picking a region on the start screen: one place that keeps the labels in step.
  chooseCounty(cid) {
    if (!COUNTIES[cid]) return;
    this.ui.countyPills?.querySelectorAll('.county-btn').forEach(b => {
      const selected = b.getAttribute('data-county') === cid;
      b.classList.toggle('active', selected);
      b.setAttribute('aria-pressed', String(selected));
    });
    this.countySystem.setCounty(cid);
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    set('selected-map-label', `已選：${COUNTIES[cid].name}`);
    set('current-county', `📍 ${COUNTIES[cid].name}`);
  }

  // Real districts: a small station entrance on the pavement and the yellow
  // boarding ring on the kerb. Its trains go to the original city's counties.
  buildRealStation(spot) {
    this.realStation = spot;
    this.stationGate = new DwellGate(spot.board);
    const g = new THREE.Group();
    g.name = 'real-station';
    const steel = new THREE.MeshStandardMaterial({ color: 0x5d6b73, roughness: 0.6, metalness: 0.3 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x9fd3e6, roughness: 0.2, transparent: true, opacity: 0.45 });
    const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = mat !== glass; g.add(m); return m; };
    for (const sx of [-1.5, 1.5]) for (const sz of [-0.7, 0.7]) box(0.12, 2.6, 0.12, steel, sx, 1.3, sz);
    box(3.4, 0.12, 1.9, steel, 0, 2.66, 0);                 // canopy
    box(3.1, 1.5, 0.05, glass, 0, 1.35, -0.72);             // back pane
    for (const sx of [-1.5, 1.5]) box(0.05, 1.5, 1.3, glass, sx, 1.35, 0);
    box(2.6, 0.5, 0.5, new THREE.MeshStandardMaterial({ color: 0x8a8478, roughness: 0.9 }), 0, 0.25, -0.35); // stair wall
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.75), new THREE.MeshStandardMaterial({ map: this.factory.createTextTexture(`${this.cityData.name}車站`, '#1d4f8a', '#ffffff', 44, 'TRAIN STATION'), roughness: 0.6 }));
    sign.position.set(0, 3.12, 0.96);
    box(3.3, 0.85, 0.08, steel, 0, 3.12, 0.9);
    g.add(sign);
    g.position.set(spot.x, 0, spot.z);
    g.rotation.y = spot.rot; // the open side and the sign face the street
    this.scene.add(g);
    const ring = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(spot.board.r, 28), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.04;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(spot.board.r - 0.2, 0.12, 4, 36), new THREE.MeshBasicMaterial({ color: 0xffd23f, toneMapped: false }));
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.12;
    ring.add(disc, rim);
    ring.position.set(spot.board.x, 0, spot.board.z);
    this.scene.add(ring);
    this.cityData.colliders.push({ minX: spot.x - 1.2, maxX: spot.x + 1.2, minZ: spot.z - 1.2, maxZ: spot.z + 1.2, type: 'box' });
  }

  // Real districts: the viewing deck is the roof of the tallest building. A
  // blue ring on the kerb beside it is the lift (same look as the county tower's).
  buildRealDeck(site) {
    this.deckSite = site;
    this.deck = new ObservationDeck();
    this.liftGate = new DwellGate(site.lift);
    const ring = new THREE.Group();
    ring.name = 'real-deck-lift';
    const disc = new THREE.Mesh(new THREE.CircleGeometry(site.lift.r, 28), new THREE.MeshBasicMaterial({ color: 0x39c6ff, transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    disc.rotation.x = -Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(site.lift.r - 0.2, 0.12, 4, 36), new THREE.MeshBasicMaterial({ color: 0x39c6ff, toneMapped: false }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.12;
    disc.position.y = 0.04;
    ring.add(disc, rim);
    ring.position.set(site.lift.x, 0, site.lift.z);
    this.scene.add(ring);
  }

  // Landmark lift: the ride freezes and the camera goes up to the viewing deck.
  openDeck() {
    if (this.deck.active || !this.running || this.paused || this.stationOpen || this.trainRide?.active || this.shopVisit?.active) return;
    this.deck.start(this.countySystem?.currentCounty?.id, this.deckSite || null);
    this.controller.keys = {};
    this.controller.speed = 0;
    this.sound?.updateEngine(0, false);
    if (this.sound?.startDeck) this.sound.startDeck(DECK_RISE_SECONDS);
    else this.sound?.playAppNotification?.();
    document.body.classList.add('deck-view');
    if (!this.deckCaptionEl && document.body?.append) {
      this.deckCaptionEl = document.createElement('div');
      this.deckCaptionEl.id = 'deck-caption';
      this.deckCaptionEl.setAttribute('role', 'status');
      const leave = () => this.closeDeck();
      this.deckCaptionEl.addEventListener('click', leave);
      document.body.append(this.deckCaptionEl);
    }
    if (this.deckCaptionEl) this.deckCaptionEl.textContent = `${deckCaption(this.deck.countyId, this.deck.site)}　←→ 轉頭 · 按 Esc 或點這裡下樓`;
    this.deckThoughtDue = true;
  }

  closeDeck() {
    if (!this.deck?.active) return;
    this.deck.stop();
    this.sound?.stopDeck?.();
    this.controller.keys = {};
    document.body.classList.remove('deck-view');
    this.cameraHeading = this.controller.heading;
    this.updateCamera(1);
  }

  // Called every frame after the sky has set the fog: move the camera and thin the haze.
  updateDeckView(dt) {
    if (!this.deck?.active) return;
    const k = this.controller.keys || {};
    const steer = (k.a || k.arrowleft ? 1 : 0) - (k.d || k.arrowright ? 1 : 0);
    this.deck.update(dt, steer);
    // Once the lift is up, one thought about the view (subtitle).
    if (this.deckThoughtDue && this.deck.t > DECK_RISE_SECONDS + 1) {
      this.deckThoughtDue = false;
      const line = this.story?.deckThought?.(this.deck.site?.name || COUNTY_TOWERS[this.deck.countyId]?.name || '觀景台');
      if (line) this.tutorial?.say(line.who, line.text, 5);
    }
    const pose = this.deck.pose();
    this.camera.position.set(...pose.position);
    this.camera.lookAt(...pose.target);
    if (this.scene.fog?.density > DECK_FOG_DENSITY) this.scene.fog.density = DECK_FOG_DENSITY;
  }

  // --- Walk-in convenience store (trial: one shop) ---
  // Returns true when the player went inside; false keeps the old pop-up
  // (other shops). Phones walk in too, steering with the on-screen buttons.
  enterShop(store) {
    const layout = shopLayout(store?.id);
    if (!layout || !this.running || this.paused) return false;
    if (typeof document === 'undefined') return false;
    this.shopVisit ||= new ShopVisit();
    if (!this.shopVisit.start(store, layout)) return false;
    this.shopRooms ||= {};
    this.shopRoom = this.shopRooms[store.id] ||= buildShopInterior(this.scene, store.id);
    this.shopRoom.visible = true;
    this.shopBow = 0;
    this.shopClerkYaw = 0;
    this.flashShopDoor();
    this.controller.keys = {};
    this.shopChime = store.id === 'seven_eleven';
    if (this.shopChime) this.sound?.playConvenienceDoorbell?.();
    this.sound?.startShopRoom?.();
    const rider = this.taiwanSandbox?.footRider;
    this.shopRiderWasVisible = rider?.visible;
    if (rider) rider.visible = false;
    document.body.classList.add('indoor-view');
    this.ensureShopPanel();
    this.shopZoneShown = undefined;
    this.shopBought = false;
    this.shopIdleSaid = 0;
    this.shopIdle = 0;
    this.shopNote = this.shopSay('greet') || layout.greeting || '店員：「歡迎光臨！」';
    this.renderShopPanel();
    return true;
  }

  // --- Walk-in temple hall: pray for the charm, draw a fortune stick ---
  enterTemple() {
    if (!this.running || this.paused || this.cityData?.real || typeof document === 'undefined') return false;
    if (this.shopVisit?.active || this.deck?.active || this.stationOpen || this.trainRide?.active || this.photo?.active) return false;
    this.shopVisit ||= new ShopVisit();
    if (!this.shopVisit.start({ id: 'ciyou_temple', name: '慈祐宮' }, TEMPLE_LAYOUT)) return false;
    this.templeRoom ||= buildTempleInterior(this.scene);
    this.templeRoom.visible = true;
    this.flashShopDoor();
    this.controller.keys = {};
    this.controller.speed = 0;
    this.sound?.playTempleGong?.();
    this.sound?.startRoom?.('temple');
    const rider = this.taiwanSandbox?.footRider;
    this.shopRiderWasVisible = rider?.visible;
    if (rider) rider.visible = false;
    document.body.classList.add('indoor-view');
    this.ensureShopPanel();
    this.shopZoneShown = undefined;
    this.templePrayed = false;
    this.shopNote = '🛕 殿內香煙裊裊，媽祖端坐正中。';
    this.renderShopPanel();
    return true;
  }

  leaveTemple() {
    this.shopVisit.stop();
    if (this.templeRoom) this.templeRoom.visible = false;
    this.flashShopDoor();
    const rider = this.taiwanSandbox?.footRider;
    if (rider && this.shopRiderWasVisible !== undefined) rider.visible = this.shopRiderWasVisible;
    this.controller.keys = {};
    document.body.classList.remove('indoor-view');
    this.sound?.stopRoom?.();
    this.cameraHeading = this.controller.heading;
    this.updateCamera(1);
  }

  renderTemplePanel() {
    const visit = this.shopVisit, zone = visit.zone;
    const touch = document.body.classList.contains('touch-enabled');
    let html = '';
    if (zone === 'pray') {
      html = `<div class="shop-counter-title">🙏 拜墊</div><button data-key="1"><b>1</b> 合掌拜拜 <span>免費</span><small>求一張過爐平安符，摔車時擋一次</small></button>`;
    } else if (zone === 'fortune') {
      const wait = fortuneWait(this.templeFortuneAt, performance.now() / 1000);
      html = `<div class="shop-counter-title">🎋 求籤處</div><button data-key="1"><b>1</b> 搖籤筒求一支籤 <span>${wait ? `再等 ${wait} 秒` : '免費'}</span><small>上籤有信徒添的紅包，下籤提醒你慢慢騎</small></button>`;
    } else if (zone === 'door') {
      html = `<button data-leave="1">${templeHint('door', touch)}</button>`;
    } else {
      html = `<div class="shop-counter-tip">${templeHint('floor', touch)}</div>`;
    }
    if (this.shopNote) html = `<div class="shop-counter-note">${this.shopNote}</div>` + html;
    this.shopPanel.innerHTML = html;
    this.shopZoneShown = zone;
  }

  templeAct(key) {
    const visit = this.shopVisit;
    if (key !== '1') return;
    if (visit.zone === 'pray') {
      const had = this.controller.hasMazuShield;
      this.controller.hasMazuShield = true;
      this.templePrayed = true;
      this.sound?.playTempleGong?.();
      this.shopNote = had ? '🙏 平安符還在身上，媽祖保佑你一路順風。' : '✅ 拿到過爐平安符：下次摔車時替你擋一次。';
    } else if (visit.zone === 'fortune') {
      const now = performance.now() / 1000, wait = fortuneWait(this.templeFortuneAt, now);
      if (wait) { this.shopNote = `⏳ 一次只求一支籤，再等 ${wait} 秒。`; this.renderShopPanel(); return; }
      const f = drawFortune();
      this.templeFortuneAt = now;
      if (f.cash) { this.gameMode.totalEarnings += f.cash; this.saveCareer?.(); }
      this.sound?.playTempleGong?.();
      this.shopNote = `🎋 ${f.grade}${f.cash ? `（紅包 +$${f.cash}）` : ''}<br>「${f.verse}」<br>解曰：${f.read}`;
    } else return;
    this.renderShopPanel();
  }

  ensureShopPanel() {
    if (this.shopPanel) return;
    const panel = document.createElement('div');
    panel.id = 'shop-counter';
    panel.setAttribute('role', 'status');
    panel.addEventListener('click', (e) => {
      const btn = e.target?.closest?.('button');
      if (btn?.dataset.key) this.buyAtCounter(btn.dataset.key);
      else if (btn?.dataset.leave) this.leaveShop();
    });
    document.body.append(panel);
    this.shopPanel = panel;
  }

  // What the clerk says in the walk-in shop, for where the story and the weather stand.
  shopSay(kind) {
    const store = this.shopVisit?.store, sandbox = this.taiwanSandbox;
    if (!store || !sandbox?.storyPlaces) return '';
    return shopLine(store.id, sandbox.storyPlaces, sandbox.storeFlags?.() || {}, kind, { bought: this.shopBought })?.line || '';
  }

  leaveShop() {
    if (!this.shopVisit?.active) return;
    if (this.shopVisit.room?.kind === 'temple') return this.leaveTemple();
    const bye = shopLine(this.shopVisit.store?.id, this.taiwanSandbox?.storyPlaces, this.taiwanSandbox?.storeFlags?.() || {}, 'bye', { bought: this.shopBought });
    this.shopVisit.stop();
    // Back on the street the usual subtitle line carries the goodbye.
    if (bye) this.tutorial?.say?.(bye.who, bye.text.replace(/^「|」$/g, ''), 3);
    if (this.shopRoom) this.shopRoom.visible = false;
    this.flashShopDoor();
    const rider = this.taiwanSandbox?.footRider;
    if (rider && this.shopRiderWasVisible !== undefined) rider.visible = this.shopRiderWasVisible;
    this.controller.keys = {};
    document.body.classList.remove('indoor-view');
    this.sound?.stopShopRoom?.();
    if (this.shopChime) this.sound?.playConvenienceDoorbell?.();
    this.cameraHeading = this.controller.heading;
    this.updateCamera(1);
  }

  // A quick dip to dark as the door opens, so going in and out is not a hard cut.
  flashShopDoor() {
    if (typeof document === 'undefined' || !document.body?.append) return;
    if (!this.shopFadeEl) {
      this.shopFadeEl = document.createElement('div');
      this.shopFadeEl.id = 'shop-fade';
      document.body.append(this.shopFadeEl);
    }
    this.shopFadeEl.classList.remove('run');
    void this.shopFadeEl.offsetWidth;
    this.shopFadeEl.classList.add('run');
  }

  renderShopPanel() {
    const visit = this.shopVisit;
    if (!this.shopPanel || !visit?.active) return;
    if (visit.room?.kind === 'temple') return this.renderTemplePanel();
    const zone = visit.zone;
    const cash = this.gameMode?.totalEarnings || 0;
    const touch = document.body.classList.contains('touch-enabled');
    let html = '';
    if (zone === 'counter') {
      html = `<div class="shop-counter-title">${visit.room.counterTitle || '🧾 櫃台'}　現金 $${cash}</div>` + counterMenu(visit.store.items).map(m =>
        `<button data-key="${m.key}"><b>${m.key}</b> ${m.label} <span>$${m.price}</span><small>${m.note}</small></button>`).join('');
    } else if (zone === 'door') {
      html = `<button data-leave="1">${shopHint('door', touch, visit.room.floorHint)}</button>`;
    } else {
      html = `<div class="shop-counter-tip">${shopHint('floor', touch, visit.room.floorHint)}</div>`;
    }
    if (this.shopNote) html = `<div class="shop-counter-note">${this.shopNote}</div>` + html;
    this.shopPanel.innerHTML = html;
    this.shopZoneShown = zone;
  }

  buyAtCounter(key) {
    const visit = this.shopVisit;
    if (visit?.active && visit.room?.kind === 'temple') return this.templeAct(key);
    if (!visit?.active || visit.zone !== 'counter') return;
    const item = counterMenu(visit.store.items).find(m => m.key === key);
    if (!item) return;
    const before = this.gameMode?.totalEarnings || 0;
    this.taiwanSandbox?.buyStoreItem(item.type, item.price, item.id, visit.store);
    const paid = (this.gameMode?.totalEarnings || 0) < before || item.price === 0;
    if (paid) this.shopBow = CLERK_BOW_SECONDS;
    if (paid) this.shopBought = true;
    this.shopIdle = 0;
    const said = this.shopSay(paid ? 'thanks' : 'broke');
    this.shopNote = (paid ? `✅ 買了 ${item.label}：${item.note}` : `⚠️ 現金不足，${item.label} 要 $${item.price}`) + (said ? `<br>${said}` : '');
    this.saveCareer?.();
    this.renderShopPanel();
  }

  // Every frame while inside: walk, place the camera at eye height, refresh the panel.
  updateShopVisit(dt) {
    const visit = this.shopVisit;
    if (!visit?.active || this.paused) return;
    if (visit.update(dt, footInput(this.controller.keys || {}))) this.sound?.playFootstep?.(false);
    const pose = visit.pose();
    const temple = visit.room?.kind === 'temple', O = temple ? TEMPLE_ORIGIN : SHOP_ORIGIN;
    this.camera.position.set(O.x + pose.position[0], O.y + pose.position[1], O.z + pose.position[2]);
    this.camera.lookAt(O.x + pose.target[0], O.y + pose.target[1], O.z + pose.target[2]);
    if (temple) {
      if (visit.zone !== this.shopZoneShown) { this.shopNote = ''; this.renderShopPanel(); }
      return;
    }
    const clerk = this.shopRoom?.userData.clerk;
    if (clerk) {
      this.shopBow = Math.max(0, (this.shopBow || 0) - dt);
      const pose = clerkPose(visit, this.shopBow, visit.room.clerk);
      this.shopClerkYaw += (pose.yaw - this.shopClerkYaw) * Math.min(1, dt * 5);
      clerk.rotation.set(pose.bow, this.shopClerkYaw, 0, 'YXZ');
    }
    // Wandering the aisles for a while gets a remark from the till, twice a visit at most.
    if (!visit.zone) {
      this.shopIdle = (this.shopIdle || 0) + dt;
      if (this.shopIdle > 9 && (this.shopIdleSaid || 0) < 2) {
        const said = this.shopSay('idle');
        if (said && said !== this.shopNote) { this.shopNote = said; this.shopIdleSaid = (this.shopIdleSaid || 0) + 1; this.shopIdle = 0; this.renderShopPanel(); }
      }
    }
    if (visit.zone !== this.shopZoneShown) {
      if (visit.zone !== 'counter' && this.shopZoneShown === 'counter') this.shopNote = '';
      this.renderShopPanel();
    }
  }

  // --- Photo mode: the world stands still, the camera circles the rider, Enter saves a PNG ---
  openPhotoMode() {
    if (!this.running || this.deck?.active || this.shopVisit?.active || this.stationOpen || this.trainRide?.active || this.mapOpen) return false;
    if (this.gameMode?.state === 'GAME_OVER' || this.gameMode?.state === 'SUMMARY') return false;
    this.photo ||= new PhotoMode();
    if (this.photo.active) return false;
    if (this.paused) this.setPaused(false);
    this.photo.start(this.controller.heading);
    this.setPhotoMarkersHidden(true);
    this.controller.keys = {};
    this.sound?.updateEngine(0, false);
    document.body.classList.add('photo-view');
    if (!this.photoBar && document.body?.append) {
      const bar = document.createElement('div');
      bar.id = 'photo-bar';
      bar.setAttribute('role', 'toolbar');
      bar.setAttribute('aria-label', '拍照模式');
      bar.innerHTML = `<span class="photo-spot" role="status"></span><span class="photo-bar-tip"></span>
        <button data-photo="out" aria-label="拉遠">－</button><button data-photo="in" aria-label="拉近">＋</button>
        <button data-photo="lens" class="photo-lens">鏡頭：標準</button><button data-photo="sky" aria-label="切換時段與天氣">🌤 時段</button>
        <button data-photo="shoot" class="photo-shoot">📸 存圖</button><button data-photo="close">返回</button>`;
      bar.addEventListener('click', (e) => {
        const act = e.target?.closest?.('button')?.dataset.photo;
        if (act === 'shoot') this.photoWanted = true;
        else if (act === 'close') this.closePhotoMode();
        else if (act === 'in') this.photo.orbit(0, 0, -1.2);
        else if (act === 'out') this.photo.orbit(0, 0, 1.2);
        else if (act === 'lens') this.cyclePhotoLens();
        else if (act === 'sky') this.timeWeather?.nextMode();
      });
      document.body.append(bar);
      this.photoBar = bar;
      // Drag to look around, wheel to zoom: works with a mouse and with a finger.
      const canvas = this.renderer.domElement;
      let last = null;
      canvas.addEventListener('pointerdown', (e) => { if (this.photo.active) { last = [e.clientX, e.clientY]; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} } });
      canvas.addEventListener('pointermove', (e) => {
        if (!this.photo.active || !last) return;
        this.photo.orbit(-(e.clientX - last[0]) * 0.006, (e.clientY - last[1]) * 0.005, 0);
        last = [e.clientX, e.clientY];
      });
      const end = () => { last = null; };
      canvas.addEventListener('pointerup', end);
      canvas.addEventListener('pointercancel', end);
      canvas.addEventListener('wheel', (e) => { if (this.photo.active) { e.preventDefault(); this.photo.orbit(0, 0, Math.sign(e.deltaY) * 0.8); } }, { passive: false });
    }
    const touch = document.body.classList.contains('touch-enabled');
    if (this.photoBar) this.photoBar.querySelector('.photo-bar-tip').textContent = touch ? '拖曳畫面轉鏡頭' : '拖曳或 A/D W/S 轉鏡頭 · Q/E 遠近 · Z/X 鏡頭 · T 時段 · Enter 存圖';
    return true;
  }

  // Guidance drawn in the world (route arrows, delivery and shop rings and light
  // columns) has no place in a photo: hide it while framing, put it back after.
  setPhotoMarkersHidden(hidden) {
    if (!hidden) {
      for (const [obj, was] of this.photoHidden || []) obj.visible = was;
      this.photoHidden = null;
      return;
    }
    if (this.photoHidden) return;
    const groups = [
      this.cityData?.pickupBeacon,
      ...(this.cityData?.destinations || []).map(d => d.beaconMesh),
      ...(this.taiwanSandbox?.beaconMeshes || []).map(b => b.group),
      ...(this.taiwanSandbox?.storeBeacons || []).map(b => b.group)
    ].filter(Boolean);
    const targets = photoMarkerTargets(groups);
    if (this.routeChevronsGroup) targets.push(this.routeChevronsGroup);
    if (this.gameMode?.navArrow) targets.push(this.gameMode.navArrow);
    if (this.taiwanSandbox?.navArrow) targets.push(this.taiwanSandbox.navArrow);
    if (this.roadsideView) targets.push(this.roadsideView.marker);
    this.photoHidden = targets.map(obj => [obj, obj.visible]);
    for (const obj of targets) obj.visible = false;
  }

  albumLine() {
    const { count, total } = this.albumState();
    return total ? `📸 街頭相簿 ${count} / ${total}` : '';
  }

  // --- Street album: places photographed in photo mode ---
  albumState() {
    this.album ||= new PhotoAlbum(globalThis.localStorage, { key: this.cityData?.real ? `formosa.album.v1.${this.cityData.id}` : 'formosa.album.v1' });
    const spots = albumSpots(this.cityData?.landmarks || [], this.mapPois());
    return { album: this.album, spots, count: this.album.count(spots), total: spots.length };
  }

  // Places inside the frame right now, nearest the middle first.
  framedAlbumSpots(spots) {
    this.albumProbe ||= new THREE.Vector3();
    this.camera.updateMatrixWorld();
    const out = [];
    for (const spot of spots) {
      const ndc = this.albumProbe.set(spot.x, spot.y, spot.z).project(this.camera);
      const distance = Math.hypot(spot.x - this.camera.position.x, spot.z - this.camera.position.z);
      if (spotFramed(ndc, distance)) out.push({ spot, ndc: { x: ndc.x, y: ndc.y } });
    }
    return out;
  }

  setAlbumCaption(text, hold = 0) {
    const el = this.photoBar?.querySelector('.photo-spot');
    if (!el) return;
    if (hold) this.albumHold = hold;
    if (el.textContent !== text) el.textContent = text;
    el.classList.toggle('show', !!text);
  }

  // The lens button steps through telephoto, standard and wide.
  cyclePhotoLens() {
    const next = { 望遠: 50, 標準: 78, 廣角: 28 }[lensName(this.photo.fov)];
    this.photo.lens(next - this.photo.fov);
  }

  closePhotoMode() {
    if (!this.photo?.active) return;
    this.photo.stop();
    this.setPhotoMarkersHidden(false);
    this.photoWanted = false;
    this.controller.keys = {};
    document.body.classList.remove('photo-view');
    this.cameraHeading = this.controller.heading;
    this.updateCamera(1);
  }

  // Every frame while framing a shot: held keys move the camera round the rider.
  updatePhotoView(dt) {
    if (!this.photo?.active) return;
    const k = this.controller.keys || {};
    const axis = (plus, minus) => (plus.some(x => k[x]) ? 1 : 0) - (minus.some(x => k[x]) ? 1 : 0);
    this.photo.update(dt, { turn: axis(['d', 'arrowright'], ['a', 'arrowleft']), tilt: axis(['w', 'arrowup'], ['s', 'arrowdown']), zoom: axis(['q'], ['e']), lens: axis(['x'], ['z']) });
    const onFoot = this.taiwanSandbox?.playerMode === 'on_foot';
    const pos = onFoot ? this.taiwanSandbox.footPos : this.controller.position;
    const pose = this.photo.pose({ x: pos.x, y: 0, z: pos.z });
    this.camera.position.set(...pose.position);
    this.camera.lookAt(...pose.target);
    if (Math.abs(this.camera.fov - this.photo.fov) > 0.01) {
      this.camera.fov = this.photo.fov;
      this.camera.updateProjectionMatrix();
      const lensBtn = this.photoBar?.querySelector('.photo-lens');
      if (lensBtn) lensBtn.textContent = `鏡頭：${lensName(this.photo.fov)}`;
    }
    // Other per-frame code may switch a marker back on; the photo wins while framing.
    for (const [obj] of this.photoHidden || []) obj.visible = false;
    // Say which album place is in frame (a result message stays up for a moment first).
    this.albumHold = Math.max(0, (this.albumHold || 0) - dt);
    if (!this.albumHold) {
      const { album, spots, count, total } = this.albumState();
      const best = bestFramed(this.framedAlbumSpots(spots))?.spot;
      this.setAlbumCaption(albumCaption(best, best && album.has(best.id), count, total));
    }
  }

  // Called straight after the frame is drawn, while the canvas still holds it.
  savePhoto() {
    this.photoWanted = false;
    this.sound?.playCameraShutter?.();
    const canvas = this.renderer.domElement;
    const name = photoFileName();
    this.sound?.playCameraShutter?.();
    this.triggerScreenFlash?.();
    const { album, spots, total } = this.albumState();
    const fresh = album.capture(this.framedAlbumSpots(spots).map(f => f.spot));
    if (fresh.length) {
      const complete = album.complete(spots);
      if (this.gameMode) this.gameMode.totalEarnings += fresh.length * ALBUM_REWARD + (complete ? ALBUM_FULL_BONUS : 0);
      this.setAlbumCaption(albumToast(fresh, album.count(spots), total, complete), 3.5);
      this.sound?.playCoinPickup?.();
      this.saveCareer?.();
    }
    canvas.toBlob?.((blob) => {
      if (!blob) return;
      this.lastPhoto = { name, bytes: blob.size };
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }, 'image/png');
  }

  // Ticket board of the train station: pick a county and arrive there.
  buildStationDialog() {
    if (typeof document === 'undefined' || !document.body?.append || document.getElementById('station-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'station-modal';
    modal.className = 'modal-overlay hidden';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'station-title');
    modal.innerHTML = `<div class="modal-box station-box">
      <div class="retro-badge">TICKETS</div>
      <h2 id="station-title">🚉 要搭去哪裡？</h2>
      <p class="station-greeting"></p>
      <p>機車跟你一起上車。訂單、收入和集章都會保留。</p>
      <div class="station-grid"></div>
      <button class="return-menu-button" data-close="1">先不搭 · Esc</button>
    </div>`;
    const grid = modal.querySelector('.station-grid');
    for (const c of Object.values(COUNTIES)) {
      const b = document.createElement('button');
      b.className = 'pause-quick-btn station-dest';
      b.dataset.county = c.id;
      b.textContent = c.name;
      grid.append(b);
    }
    // Real-street districts are other maps: the train loads them (and from one, loads the original city).
    const real = !!this.cityData?.real;
    for (const m of real ? [] : realMapList()) {
      const b = document.createElement('button');
      b.className = 'pause-quick-btn station-dest station-far';
      b.dataset.map = m.id;
      b.textContent = `${m.title}（實景街區）`;
      grid.append(b);
    }
    // From a district nothing rides along to the same map: drop the line that says so.
    if (real) modal.querySelector('.station-greeting')?.nextElementSibling?.remove();
    const note = document.createElement('p');
    note.className = 'station-far-note';
    note.textContent = real
      ? '這裡的車都開往原本的城市：會換一張地圖，這一班到此結束，存下來的進度都還在。'
      : '去實景街區會換一張地圖，這一班到此結束，存下來的進度都還在。';
    grid.insertAdjacentElement('afterend', note);
    modal.addEventListener('click', (e) => {
      const btn = e.target?.closest?.('button');
      if (!btn) return;
      if (btn.dataset.map) this.rideTrainAway(btn.dataset.map, null, btn.textContent);
      else if (btn.dataset.county && real) this.rideTrainAway(null, btn.dataset.county, COUNTIES[btn.dataset.county].name);
      else if (btn.dataset.county) this.rideTrainTo(btn.dataset.county);
      this.closeStationDialog();
    });
    document.body.append(modal);
    this.stationModal = modal;

    this.trainRide = new TrainRide();
    const ride = document.createElement('div');
    ride.id = 'train-ride';
    ride.className = 'hidden';
    ride.setAttribute('role', 'status');
    ride.innerHTML = `<div class="train-ride-window"><div class="train-ride-hills"></div><div class="train-ride-poles"></div></div>
      <div class="train-ride-route"></div><div class="train-ride-next"></div>`;
    document.body.append(ride);
    this.trainRideEl = ride;
  }

  openStationDialog() {
    if (!this.stationModal || this.stationOpen || this.trainRide?.active || !this.running || this.paused) return;
    this.sound?.playStationChime?.();
    const here = this.cityData?.real ? null : this.countySystem?.currentCounty?.id; // from a district every county is a ride away
    this.stationModal.querySelectorAll('.station-dest[data-county]').forEach(b => {
      const current = b.dataset.county === here;
      b.disabled = current;
      b.textContent = current ? `${COUNTIES[b.dataset.county].name}（目前所在）` : COUNTIES[b.dataset.county].name;
    });
    const greet = this.stationModal.querySelector('.station-greeting');
    if (greet) greet.textContent = this.story?.stationGreeting?.() || '';
    this.stationOpen = true;
    this.controller.keys = {};
    this.controller.speed = 0;
    this.sound?.updateEngine(0, false);
    this.stationModal.classList.remove('hidden');
    this.stationModal.querySelector('.station-dest:not(:disabled)')?.focus();
  }

  closeStationDialog() {
    if (!this.stationOpen) return;
    this.stationOpen = false;
    this.controller.keys = {};
    this.stationModal?.classList.add('hidden');
  }

  rideTrainTo(cid) {
    if (!COUNTIES[cid] || cid === this.countySystem?.currentCounty?.id) return;
    const from = this.countySystem?.currentCounty?.id;
    if (!this.trainRide.start(cid)) return;
    this.controller.keys = {};
    this.controller.speed = 0;
    this.sound?.updateEngine(0, false);
    if (this.sound?.playTrainRide) this.sound.playTrainRide(TRAIN_RIDE_SECONDS);
    else this.sound?.playStationChime?.();
    const el = this.trainRideEl;
    el.querySelector('.train-ride-route').textContent = rideCaption(stationName(countyPlaces(from).city), stationName(countyPlaces(cid).city));
    el.querySelector('.train-ride-next').textContent = `下一站　${COUNTIES[cid].name}`;
    el.style.opacity = '0';
    el.classList.remove('hidden');
  }

  // A ride to another map: the same curtain, then the other map is loaded.
  // mapId: a real district, or null for the original city (then `county` is where to get off).
  rideTrainAway(mapId, county, label) {
    const fromName = this.cityData?.real ? this.cityData.name : countyPlaces(this.countySystem?.currentCounty?.id).city;
    if (!this.trainRide.start(county || mapId || 'away')) return;
    this.trainAway = { mapId, arrival: { county, from: fromName } };
    this.controller.keys = {};
    this.controller.speed = 0;
    this.sound?.updateEngine(0, false);
    if (this.sound?.playTrainRide) this.sound.playTrainRide(TRAIN_RIDE_SECONDS);
    else this.sound?.playStationChime?.();
    const el = this.trainRideEl;
    el.querySelector('.train-ride-route').textContent = rideCaption(`${fromName}車站`, label);
    el.querySelector('.train-ride-next').textContent = `下一站　${label}`;
    el.style.opacity = '0';
    el.classList.remove('hidden');
  }

  // The player came by train from another map (see rideTrainAway): get off in the
  // county they bought a ticket for, and say so once the shift starts.
  welcomeArrival() {
    const note = takeArrival();
    if (!note) return;
    if (!this.cityData?.real && note.county && COUNTIES[note.county]) this.chooseCounty(note.county);
    const here = this.cityData?.real ? this.cityData.name : COUNTIES[this.countySystem?.currentCounty?.id]?.name;
    this.arrivalToast = `🚉 從${note.from || '外地'}搭車抵達${here || ''} · 新的一班從這裡開始`;
  }

  // Runs every frame, also while the game itself is held still by the ride.
  updateTrainRide(dt) {
    const ride = this.trainRide;
    if (!ride?.active || this.paused) return;
    const { swap, done } = ride.update(dt);
    if (swap && this.trainAway) {
      // The curtain is closed: load the other map. It stays closed until the page changes.
      const away = this.trainAway;
      this.trainAway = null;
      ride.active = false;
      this.trainRideEl.style.opacity = '1';
      leaveByTrain(away.mapId, away.arrival);
      return;
    }
    if (swap) this.chooseCounty(swap);
    this.trainRideEl.style.opacity = String(ride.cover);
    if (done) {
      this.trainRideEl.classList.add('hidden');
      this.controller.keys = {};
      const cid = ride.to;
      this.showOuterToast(`🚉 抵達${countyPlaces(cid).city}車站 · 歡迎來到${COUNTIES[cid].name}`);
      this.story?.onArrival?.();
    }
  }

  // Where the player is, for the pause menu: region, district, road and a one-line intro.
  pausePlaceInfo() {
    const pos = this.taiwanSandbox?.playerMode === 'on_foot' ? this.taiwanSandbox.footPos : this.controller.position;
    const county = this.countySystem?.currentCounty;
    const district = this.streetLife?.currentDistrict;
    const road = this.getCurrentRoadName(pos.x, pos.z).name;
    if (this.cityData?.real) return { title: `台北市 · ${this.cityData.name}`, intro: [this.cityData.subtitle, road && `目前在${road}`].filter(Boolean).join('　'), shrines: [this.shrineHunt && `🙏 隱藏土地公廟 ${this.shrineHunt.count} / ${this.shrineHunt.total}`, this.albumLine()].filter(Boolean).join('　') };
    return {
      title: [countyPlaces(county?.id).region, district?.name].filter(Boolean).join(' · '),
      intro: [district?.sub, road && `目前在${road}`].filter(Boolean).join('　'),
      shrines: [this.shrineHunt && `🙏 隱藏土地公廟 ${this.shrineHunt.count} / ${this.shrineHunt.total}`, this.albumLine()].filter(Boolean).join('　')
    };
  }

  // Under the start button: the premise for a first-timer, the open story
  // objective for someone coming back to a saved story.
  refreshQuickStartSub() {
    const el = document.getElementById('quick-start-sub');
    if (!el) return;
    const inStory = this.story && this.story.chapterIdx > 0;
    el.textContent = startBlurb({
      firstTime: !TaiwanSandboxSystem.hasCompletedPrologue(),
      storyLine: inStory ? this.story.progressLine() : '',
      city: this.story?.places?.city
    });
  }

  refreshPausePlace() {
    const info = this.pausePlaceInfo();
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    set('pause-place-title', `📍 ${info.title}`);
    set('pause-place-intro', info.intro);
    set('pause-place-shrines', info.shrines);
    set('pause-story', this.story?.progressLine() || '');
  }

  // Same toast the landmark stamps use.
  showOuterToast(text) {
    const toast = this.worldMap?.toast;
    if (!toast) return;
    this.notices.push({
      show: () => { toast.textContent = text; toast.classList.add('visible'); },
      hide: () => toast.classList.remove('visible'),
      seconds: 4
    });
  }

  setupWorld() {
    // 1. City Generator: the hand-built city, or a district laid out on real streets (?map=...).
    this.city = this.realMapData
      ? new RealDistrictCity(this.scene, this.factory, this.realMapData, { renderer: this.renderer })
      : new CityGenerator(this.scene, this.factory);
    this.cityData = this.city.generateCity();
    const real = !!this.cityData.real;

    // 2. Player Scooter
    this.scooter = this.factory.createPlayerScooter();
    this.scene.add(this.scooter);

    this.controller = new ScooterController(this.scooter, this.sound);
    this.controller.reset(this.cityData.bobaShop.x, this.cityData.bobaShop.z, this.cityData.startHeading || 0);
    this.traffic?.greenWave?.(this.cityData.bobaShop.z, Math.cos(this.cityData.startHeading || 0) >= 0 ? 1 : -1);
    this.scene.add(this.controller.particleGroup);

    // 3. Boba Physics System
    this.boba = new BobaPhysics(this.sound);
    this.scene.add(this.boba.particleGroup);

    // 4. Traffic System
    this.traffic = new TrafficSystem(this.scene, this.factory, this.sound);
    if (real) {
      // The hand-placed street events, police car and stations belong to the
      // old layout; on real streets only ambient traffic runs for now.
      this.traffic.useRealStreets({ offCarriageway: (x, z) => !this.cityData.isRoad(x, z) });
      // The street events that work anywhere (parked vans, potholes, stalls, the
      // snitch...) are placed along the real roads; the moving parades wait.
      this.traffic.spawnRealEvents(this.cityData.streetEvents.map(eventSegment).filter(Boolean));
      // The district's own hidden shrines (saved apart from the original city's) and the tyre pump.
      if (this.cityData.shrines?.length) {
        this.shrineHunt = new ShrineHunt(globalThis.localStorage, { shrines: this.cityData.shrines, key: `formosa.shrines.v1.${this.cityData.id}` });
        this.shrines = buildShrines(this.scene, this.shrineHunt);
      }
      if (this.cityData.pitstop) this.traffic.placeAirPitstop(this.cityData.pitstop.x, this.cityData.pitstop.z, this.cityData.pitstop.rot);
      // The moving ones are spawned at the start and put on their lanes once traffic exists.
      this.traffic.spawnSegmentEvents(movingActorSegments(this.cityData.bobaShop));
      this.flattenTrafficModels();
    } else {
      this.traffic.spawnTrafficGrid(this.cityData.segments);
      this.flattenTrafficModels();
      this.buildOuterDistricts();
      this.shrineHunt = new ShrineHunt(globalThis.localStorage);
      this.shrines = buildShrines(this.scene, this.shrineHunt);
    }
    this.trimTinyShadowCasters();
    this.outerTraffic = real
      ? new RealTraffic(this.scene, this.factory, {
          lanes: this.cityData.lanes, roads: this.city.map.ground, start: this.cityData.bobaShop,
          isBlocked: (x, z) => this.cityData.isRoad(x, z) || this.cityData.isBuilding(x, z),
          signalStops: this.cityData.signalStops,
          crossings: this.cityData.crossings,
          obstacles: this.cityData.streetEvents.filter(e => (e.solid && ['alphard', 'taxi', 'truck'].includes(e.type)) || ['templeParade', 'checkpoint', 'sobriety'].includes(e.type))
            .map(e => ({ x: e.x, z: e.z, r: e.type === 'templeParade' ? 2.6 : e.type === 'checkpoint' ? 1.4 : e.type === 'sobriety' ? 1.9 : 1.1 }))
        })
      : new OuterTraffic(this.scene, this.factory, { colliders: this.cityData.colliders });
    if (real) this.outerTraffic.guests = this.traffic.putOnRails(this.outerTraffic.lanes, advanceRail);
    this.outerTraffic.onCombo = (title, pts) => { if (this.canScoreStunts()) this.gameMode.addCombo(title, pts); };
    // Crossing rules on real districts: fined and wanted through the same channels as the original city's.
    this.outerTraffic.onFine = (reason, amount, heat) => { this.sound?.soundFine?.(reason); this.traffic.onFineEvent?.(reason, amount); if (heat) this.traffic.addWantedHeat(heat); };
    const outerCombo = (title, pts) => { if (this.canScoreStunts()) this.gameMode.addCombo(title, pts); };
    // The ring challenge: the outer ring road, or a lap of the real district's wide streets.
    const realRing = real ? this.cityData.ringCheckpoints || [] : null;
    if (!real || realRing.length) {
      this.ringRace = real
        ? new RingRace(this.scene, undefined, { checkpoints: realRing, bestKey: `formosa.ringRace.best.${this.cityData.id}` })
        : new RingRace(this.scene);
      this.ringCheckpoints = real ? realRing : RING_CHECKPOINTS;
      if (real) this.ringRace.region = this.cityData.name;
      this.ringRace.onCombo = outerCombo;
      this.ringRace.onMessage = (text) => this.showOuterToast(text);
    }
    if (!real || this.cityData.zones?.length > 1) {
      // A real district has its own neighbourhoods and save; the one the shift starts in is known.
      const zones = real ? this.cityData.zones : null;
      this.districtDiscovery = zones
        ? new DistrictDiscovery(undefined, {
            districts: zones, at: (x, z) => zoneAt(zones, x, z), key: `formosa.districts.v1.${this.cityData.id}`,
            home: zoneAt(zones, this.cityData.bobaShop.x, this.cityData.bobaShop.z)?.key,
            allTitle: '巷弄全制霸', allText: `${this.cityData.name}的街區全部走過`
          })
        : new DistrictDiscovery();
      if (zones) this.districtDiscovery.region = this.cityData.name;
      this.districtDiscovery.onCombo = outerCombo;
      this.districtDiscovery.onMessage = (text) => { this.sound?.playDistrictFound?.(text.startsWith('🎉')); this.showOuterToast(text); };
    }
    if (real && this.cityData.deckSite) this.buildRealDeck(this.cityData.deckSite);

    // Connect combo callbacks
    this.traffic.onComboEvent = (title, pts) => {
      if (!this.canScoreStunts()) return;
      this.gameMode.addCombo(title, pts);
      if (title.includes('台北橋')) this.achievementManager?.addProgress('TAIPEI_SWARM', 1);
      if (title.includes('酒測零檢出')) this.achievementManager?.addProgress('SOBRIETY_KING', 1);
      // Its description asks for a honk, so merely riding past the truck does not count.
      if (title.includes('土窯雞打招呼') && (this.controller.keys['h'] || this.controller.hornPressed)) this.achievementManager?.addProgress('CHICKEN_FRIEND', 1);
      if (title.includes('翹孤輪')) this.achievementManager?.addProgress('WHEELIE_GHOST', 1);
      if (title.includes('高雄式左轉')) this.achievementManager?.addProgress('KAOHSIUNG_KING', 1);
      if (title.includes('掃除違規路霸')) this.achievementManager?.addProgress('STREET_CLEANER', 1);
      if (title.includes('垃圾車')) this.achievementManager?.addProgress('GARBAGE_HERO', 1);
      if (title.includes('猴子') || title.includes('搶單猴')) this.achievementManager?.addProgress('MONKEY_RACER', 1);
      if (title.includes('夜市')) this.achievementManager?.addProgress('NIGHT_MARKET_DRIFT', 1);
      if (title.includes('兩段式待轉')) this.achievementManager?.addProgress('HOOK_TURN_MASTER', 1);
      if (title.includes('粉紅超跑')) this.achievementManager?.addProgress('MAZU_BLESSING', 1);
      if (title.includes('禮讓行人')) this.achievementManager?.addProgress('PEDESTRIAN_HERO', 1);
      if (title.includes('甩尾擺脫警方')) this.achievementManager?.addProgress('POLICE_ESCAPE', 1);
      if (title.includes('流水席')) this.achievementManager?.addProgress('BANQUET_DRIFTER', 1);
      if (title.includes('平交道極限生死時速')) this.achievementManager?.addProgress('TRAIN_CROSSING_HERO', 1);
      if (title.includes('拖吊車') || title.includes('破風')) this.achievementManager?.addProgress('TOW_DRAFTER', 1);
      if (title.includes('繞錐') || title.includes('工務段')) this.achievementManager?.addProgress('CONE_SLALOM_PRO', 1);
      if (title.includes('雙子星') || title.includes('結冰水')) this.achievementManager?.addProgress('FROZEN_WATER_HERO', 1);
      if (title.includes('風雨無阻') || title.includes('颱風')) this.achievementManager?.addProgress('TYPHOON_RIDER', 1);
      if (title.includes('橋下躲暴雨') || title.includes('避雨')) this.achievementManager?.addProgress('BRIDGE_SHELTER_MASTER', 1);
      if (title.includes('夜市萌貓') || title.includes('大橘貓')) this.achievementManager?.addProgress('CAT_WHISPERER', 1);
      if (title.includes('垃圾車') || title.includes('少女的祈禱')) this.achievementManager?.addProgress('GARBAGE_TRUCK_CHASER', 1);
      if (title.includes('水門') || title.includes('越堤')) this.achievementManager?.addProgress('FLOODGATE_FLYER', 1);
      if (title.includes('百鴿齊飛') || title.includes('鴿群')) this.achievementManager?.addProgress('PIGEON_WHISPERER', 1);
      if (title.includes('中油') || title.includes('加滿跳停')) this.achievementManager?.addProgress('CPC_REFUEL_HERO', 1);
      if (title.includes('騎樓迴廊') || title.includes('騎樓密道')) this.achievementManager?.addProgress('ARCADE_SLALOM_PRO', 1);
      if (title.includes('台北橋機車瀑布大突圍') || title.includes('百車爭道')) this.achievementManager?.addProgress('WATERFALL_SURGE_HERO', 1);
      if (title.includes('大冰奶') || title.includes('永和豆漿')) this.achievementManager?.addProgress('ICED_MILK_TEA_TURBO', 1);
      if (title.includes('打彈珠') || title.includes('滿貫連線')) this.achievementManager?.addProgress('PINBALL_JACKPOT_KING', 1);
      if (title.includes('西瓜堆') || title.includes('青果行')) this.achievementManager?.addProgress('WATERMELON_BOUNCE_PRO', 1);
      if (title.includes('純理髮') || title.includes('超低風阻')) this.achievementManager?.addProgress('BARBER_AERO_BOOST', 1);
      if (title.includes('土地公') || title.includes('誠心參拜')) this.achievementManager?.addProgress('EARTH_GOD_BLESSING', 1);
      if (title.includes('生大蒜') || title.includes('香腸配生大蒜')) this.achievementManager?.addProgress('SAUSAGE_GARLIC_TURBO', 1);
      if (title.includes('機車行') || title.includes('排氣檢驗')) this.achievementManager?.addProgress('SCOOTER_REPAIR_PRO', 1);
      if (title.includes('青草巷') || title.includes('百草茶')) this.achievementManager?.addProgress('HERBAL_TEA_CHILL', 1);
      if (title.includes('雙拉鍊') || title.includes('雨衣')) this.achievementManager?.addProgress('YELLOW_RAINCOAT_HERO', 1);
      if (title.includes('綠衣天使') || title.includes('中華郵政')) this.achievementManager?.addProgress('POSTAL_ESCORT_HERO', 1);
      if (title.includes('喜從天降') || title.includes('迎娶')) this.achievementManager?.addProgress('WEDDING_CONVOY_BLESSING', 1);
      if (title.includes('台電高空雲梯') || title.includes('台電工程')) this.achievementManager?.addProgress('TAIPOWER_RAMP_FLYER', 1);
      if (title.includes('捷運高架') || title.includes('捷運列車')) this.achievementManager?.addProgress('MRT_RESONANCE_HERO', 1);
      if (title.includes('石頭碳烤玉米') || title.includes('沙茶醬')) this.achievementManager?.addProgress('BBQ_CORN_MASTER', 1);
      if (title.includes('白玉甘蔗') || title.includes('甘蔗原汁')) this.achievementManager?.addProgress('SUGARCANE_REFRESH', 1);
      if (title.includes('淡水情人橋') || title.includes('海風巡航')) this.achievementManager?.addProgress('TAMSUI_BREEZE_CRUISE', 1);
      if (title.includes('士林豪大大') || title.includes('香酥雞排')) this.achievementManager?.addProgress('SHILIN_CRISPY_CHICKEN', 1);
      if (title.includes('貓空鐵觀音') || title.includes('鐵觀音回甘')) this.achievementManager?.addProgress('MAOKONG_TEA_DRIFT', 1);
      if (title.includes('重新橋') || title.includes('跳蚤市場')) this.achievementManager?.addProgress('SANCHONG_FLEA_TREASURE', 1);
      if (title.includes('北流') || title.includes('搖滾音樂祭')) this.achievementManager?.addProgress('TMC_ROCK_LEGEND', 1);
      if (title.includes('台灣黑熊') || title.includes('動物園')) this.achievementManager?.addProgress('ZOO_BLACK_BEAR_BUDDY', 1);
      if (title.includes('二重疏洪道') || title.includes('極限大騰空')) this.achievementManager?.addProgress('FLOODWAY_AIRTIME_KING', 1);
      if (title.includes('南港') || title.includes('半導體科技超頻')) this.achievementManager?.addProgress('NANGANG_TECH_PIONEER', 1);
      if (title.includes('遊覽車') || title.includes('吸尾流')) this.achievementManager?.addProgress('TOUR_BUS_SLIPSTREAM', 1);
      if (title.includes('行動發財車')) this.achievementManager?.addProgress('FACAI_CHICKEN_FEAST', 1);
      if (title.includes('官將首') || title.includes('神將護體')) this.achievementManager?.addProgress('GUAN_JIANG_SHOU_WARD', 1);
      if (title.includes('700T')) this.achievementManager?.addProgress('THSR_SONIC_CHASE', 1);
      if (title.includes('微笑單車') || title.includes('YouBike')) this.achievementManager?.addProgress('YOUBIKE_ECO_COMMUTER', 1);
      if (title.includes('夾娃娃機') || title.includes('保夾')) this.achievementManager?.addProgress('CLAW_ARCADE_JACKPOT', 1);
      if (title.includes('eTag') || title.includes('電子收費')) this.achievementManager?.addProgress('ETAG_SPEED_PASS', 1);
      if (title.includes('祥獅獻瑞') || title.includes('醒獅')) this.achievementManager?.addProgress('LION_DANCE_BLESSING', 1);
      if (title.includes('套圈圈') || title.includes('特獎')) this.achievementManager?.addProgress('RING_TOSS_MASTER', 1);
      if (title.includes('叭噗') || title.includes('十八啦')) this.achievementManager?.addProgress('BAPU_ICE_CREAM_NOSTALGIA', 1);
      if (title.includes('水泥預拌車') || title.includes('攪拌筒')) this.achievementManager?.addProgress('CEMENT_MIXER_DRAFTER', 1);
      if (title.includes('車輪餅') || title.includes('紅豆餅')) this.achievementManager?.addProgress('WHEEL_CAKE_BAKER', 1);
    };

    this.traffic.onRivalIntimidated = (sec) => {
      this.gameMode?.delayRival?.(sec);
    };

    this.traffic.onWantedChange = (heat) => {
      if (this.ui.wantedBadge) {
        if (heat > 0) {
          // Stars alone mean the police have noticed; the chase wording waits for the cruiser.
          this.ui.wantedBadge.innerText = this.traffic.pursuitActive
            ? `🚨 警車追捕中 ${'★'.repeat(heat)}`
            : `👮 警方注意中 ${'★'.repeat(heat)}`;
          this.ui.wantedBadge.classList.add('active');
        } else {
          this.ui.wantedBadge.classList.remove('active');
        }
      }
    };

    this.traffic.onWaterDropHit = () => {
      this.triggerVisorSplash();
    };

    this.traffic.onVisorClean = () => {
      if (this.ui.visorOverlay) this.ui.visorOverlay.classList.remove('active');
    };

    this.traffic.onBobaHeal = () => {
      if (this.gameMode.state !== 'DELIVERING') return;
      this.boba.sealHp = this.boba.sealMaxHp;
      this.boba.isSealBroken = false;
      if (this.canScoreStunts()) this.achievementManager?.addProgress('MAZU_BLESSING', 1);
      this.updateHUD();
    };

    this.traffic.onPuddleSplash = () => {
      this.triggerVisorSplash();
    };

    this.boba.onEggCrack = () => {
      this.triggerEggYolkSplash();
    };

    // 5. Game Mode
    this.gameMode = new GameMode(this.sound, this.boba);
    this.gameMode.initMissions(this.cityData.destinations);
    this.scene.add(this.gameMode.navArrow);
    this.initRouteChevrons();

    this.gameMode.onCargoChange = (cargo) => {
      this.controller.setCargoType(cargo.id);
      this.updateHUD();
    };

    this.gameMode.onStateChange = (state, data) => this.handleGameStateChange(state, data);
    this.gameMode.onComboPopup = (title, pts, mult) => {
      this.showComboPopup(title, pts, mult);
      if (mult !== undefined) this.onChainBeat(mult);
    };
    this.gameMode.onChainEvent = (type, data) => this.showChainResult(type, data);
    // Brief "+3s" chip on the timer when a trick buys time.
    this.gameMode.onTimeBonus = (secs) => {
      const card = this.ui.timerCard;
      if (!card) return;
      let chip = card.querySelector('.time-bonus-chip');
      if (!chip) { chip = document.createElement('span'); chip.className = 'time-bonus-chip'; card.append(chip); }
      chip.textContent = `+${secs}秒`;
      chip.classList.remove('pop'); void chip.offsetWidth; chip.classList.add('pop');
    };
    this.gameMode.onStopReached = (n, total) => {
      this.showComboPopup(`📍 第 ${n} 站送達！前往第 ${n + 1} / ${total} 站`, 0);
      this.sound?.speak(`第 ${n} 站送達，下一站！`);
    };
    this.gameMode.onRivalTaunt = (text, who) => this.tutorial?.say(who || RIVAL_SPEAKER, `「${text}」`, 3);
    this.orderTypeEl = document.createElement('div');
    this.orderTypeEl.className = 'order-type-line hidden';
    this.orderTypeEl.innerHTML = '<span></span><div class="race-bars hidden"><div class="race-row"><span>你</span><div class="race-track"><div class="race-you"></div></div></div><div class="race-row"><span>對手</span><div class="race-track"><div class="race-rival"></div></div></div></div>';
    // Order-type line and story objective share one column under the order card so
    // they stack instead of overlapping when the rival race bars expand.
    this.leftStack = document.createElement('div');
    this.leftStack.className = 'hud-left-stack';
    this.leftStack.append(this.orderTypeEl);
    document.getElementById('hud-container')?.appendChild(this.leftStack);
    this.gameMode.onOrderReceived = (order) => this.showOrderCardPopup(order);
    // Order clocks follow the street distance: from the rider (or the previous stop) to the drop.
    this.gameMode.routeMeters = (to, from = null) => {
      const start = from || this.controller.position;
      const a = { x: start.x, z: start.z }, b = { x: to.x, z: to.z };
      let path = null;
      try { path = this.cityData ? this.streetPlanner().plan(a, b) : null; } catch (_) { path = null; }
      return path ? pathLength(path) : Math.hypot(b.x - a.x, b.z - a.z) * 1.35;
    };
    this.streetLife = new StreetLife(this.scene, this.factory, this.gameMode);
    if (real) this.streetLife.useRealStreets(this.cityData);
    this.worldMap = new WorldMap(this);

    // 6. Upgrade Garage Shop
    this.shop = new UpgradeShop(this.sound, this.boba, this.controller);
    this.career = new Career();
    this.career.applyTo(this.shop);
    this.shop.applyUpgrades();
    this.gameMode.totalEarnings = this.career.money;
    this.career.onLevelUp = (lv) => this.announceLevelUp(lv);

    // Wire Fines and Screen Flash
    this.traffic.onFineEvent = (reason, amount) => {
      if (this.gameMode.state !== 'DELIVERING') return;
      this.gameMode.totalEarnings = Math.max(0, this.gameMode.totalEarnings - amount);
      // A negative amount is a reward (e.g. passing a breath test), not a deduction.
      // Zero is a warning with nothing taken.
      this.showFineToast(amount < 0 ? `${reason} +$${-amount}！` : amount === 0 ? reason : `${reason} - 扣除小費 $${amount}！`, fineKind(amount));
    };

    this.traffic.onScreenFlash = () => {
      this.triggerScreenFlash();
    };

    this.traffic.onStuntPhoto = (photoData) => {
      this.gameMode.totalEarnings += photoData.bounty;
      this.showPolaroidPhotoCard(photoData);
    };

    this.traffic.onBonusCash = (amount) => {
      this.gameMode.totalEarnings += amount;
      this.showFineToast(`獲得土窯雞外送員暖心獎勵 +$${amount}！`, 'reward');
    };

    this.controller.onComboCallback = (title, pts) => {
      if (!this.canScoreStunts()) return;
      this.gameMode.addCombo(title, pts);
      if (title.includes('水溝蓋')) this.achievementManager?.addProgress('GUTTER_GOD', 2);
      if (title.includes('翹孤輪')) this.achievementManager?.addProgress('WHEELIE_GHOST', 1);
      if (title.includes('白線') || title.includes('溜冰場')) this.achievementManager?.addProgress('WET_LINE_DRIFTER', 1);
      if (title.includes('回火放炮')) this.achievementManager?.addProgress('BACKFIRE_POP', 1);
      if (title.includes('風雨無阻') || title.includes('颱風')) this.achievementManager?.addProgress('TYPHOON_RIDER', 1);
      if (title.includes('橋下躲暴雨') || title.includes('避雨')) this.achievementManager?.addProgress('BRIDGE_SHELTER_MASTER', 1);
      if (title.includes('夜市萌貓') || title.includes('大橘貓')) this.achievementManager?.addProgress('CAT_WHISPERER', 1);
      if (title.includes('垃圾車') || title.includes('少女的祈禱')) this.achievementManager?.addProgress('GARBAGE_TRUCK_CHASER', 1);
      if (title.includes('水門') || title.includes('越堤')) this.achievementManager?.addProgress('FLOODGATE_FLYER', 1);
      if (title.includes('百鴿齊飛') || title.includes('鴿群')) this.achievementManager?.addProgress('PIGEON_WHISPERER', 1);
      if (title.includes('中油') || title.includes('加滿跳停')) this.achievementManager?.addProgress('CPC_REFUEL_HERO', 1);
      if (title.includes('騎樓迴廊') || title.includes('騎樓密道')) this.achievementManager?.addProgress('ARCADE_SLALOM_PRO', 1);
      if (title.includes('台北橋機車瀑布大突圍') || title.includes('百車爭道')) this.achievementManager?.addProgress('WATERFALL_SURGE_HERO', 1);
      if (title.includes('大冰奶') || title.includes('永和豆漿')) this.achievementManager?.addProgress('ICED_MILK_TEA_TURBO', 1);
      if (title.includes('打彈珠') || title.includes('滿貫連線')) this.achievementManager?.addProgress('PINBALL_JACKPOT_KING', 1);
      if (title.includes('西瓜堆') || title.includes('青果行')) this.achievementManager?.addProgress('WATERMELON_BOUNCE_PRO', 1);
      if (title.includes('純理髮') || title.includes('超低風阻')) this.achievementManager?.addProgress('BARBER_AERO_BOOST', 1);
      if (title.includes('土地公') || title.includes('誠心參拜')) this.achievementManager?.addProgress('EARTH_GOD_BLESSING', 1);
      if (title.includes('生大蒜') || title.includes('香腸配生大蒜')) this.achievementManager?.addProgress('SAUSAGE_GARLIC_TURBO', 1);
      if (title.includes('機車行') || title.includes('排氣檢驗')) this.achievementManager?.addProgress('SCOOTER_REPAIR_PRO', 1);
      if (title.includes('青草巷') || title.includes('百草茶')) this.achievementManager?.addProgress('HERBAL_TEA_CHILL', 1);
      if (title.includes('雙拉鍊') || title.includes('雨衣')) this.achievementManager?.addProgress('YELLOW_RAINCOAT_HERO', 1);
      if (title.includes('綠衣天使') || title.includes('中華郵政')) this.achievementManager?.addProgress('POSTAL_ESCORT_HERO', 1);
      if (title.includes('喜從天降') || title.includes('迎娶')) this.achievementManager?.addProgress('WEDDING_CONVOY_BLESSING', 1);
      if (title.includes('台電高空雲梯') || title.includes('台電工程')) this.achievementManager?.addProgress('TAIPOWER_RAMP_FLYER', 1);
      if (title.includes('捷運高架') || title.includes('捷運列車')) this.achievementManager?.addProgress('MRT_RESONANCE_HERO', 1);
      if (title.includes('石頭碳烤玉米') || title.includes('沙茶醬')) this.achievementManager?.addProgress('BBQ_CORN_MASTER', 1);
      if (title.includes('白玉甘蔗') || title.includes('甘蔗原汁')) this.achievementManager?.addProgress('SUGARCANE_REFRESH', 1);
      if (title.includes('淡水情人橋') || title.includes('海風巡航')) this.achievementManager?.addProgress('TAMSUI_BREEZE_CRUISE', 1);
      if (title.includes('士林豪大大') || title.includes('香酥雞排')) this.achievementManager?.addProgress('SHILIN_CRISPY_CHICKEN', 1);
      if (title.includes('貓空鐵觀音') || title.includes('鐵觀音回甘')) this.achievementManager?.addProgress('MAOKONG_TEA_DRIFT', 1);
      if (title.includes('重新橋') || title.includes('跳蚤市場')) this.achievementManager?.addProgress('SANCHONG_FLEA_TREASURE', 1);
      if (title.includes('北流') || title.includes('搖滾音樂祭')) this.achievementManager?.addProgress('TMC_ROCK_LEGEND', 1);
      if (title.includes('台灣黑熊') || title.includes('動物園')) this.achievementManager?.addProgress('ZOO_BLACK_BEAR_BUDDY', 1);
      if (title.includes('二重疏洪道') || title.includes('極限大騰空')) this.achievementManager?.addProgress('FLOODWAY_AIRTIME_KING', 1);
      if (title.includes('南港') || title.includes('半導體科技超頻')) this.achievementManager?.addProgress('NANGANG_TECH_PIONEER', 1);
      if (title.includes('遊覽車') || title.includes('吸尾流')) this.achievementManager?.addProgress('TOUR_BUS_SLIPSTREAM', 1);
      if (title.includes('行動發財車')) this.achievementManager?.addProgress('FACAI_CHICKEN_FEAST', 1);
      if (title.includes('官將首') || title.includes('神將護體')) this.achievementManager?.addProgress('GUAN_JIANG_SHOU_WARD', 1);
      if (title.includes('700T')) this.achievementManager?.addProgress('THSR_SONIC_CHASE', 1);
      if (title.includes('微笑單車') || title.includes('YouBike')) this.achievementManager?.addProgress('YOUBIKE_ECO_COMMUTER', 1);
      if (title.includes('夾娃娃機') || title.includes('保夾')) this.achievementManager?.addProgress('CLAW_ARCADE_JACKPOT', 1);
      if (title.includes('eTag') || title.includes('電子收費')) this.achievementManager?.addProgress('ETAG_SPEED_PASS', 1);
      if (title.includes('祥獅獻瑞') || title.includes('醒獅')) this.achievementManager?.addProgress('LION_DANCE_BLESSING', 1);
      if (title.includes('套圈圈') || title.includes('特獎')) this.achievementManager?.addProgress('RING_TOSS_MASTER', 1);
      if (title.includes('叭噗') || title.includes('十八啦')) this.achievementManager?.addProgress('BAPU_ICE_CREAM_NOSTALGIA', 1);
      if (title.includes('水泥預拌車') || title.includes('攪拌筒')) this.achievementManager?.addProgress('CEMENT_MIXER_DRAFTER', 1);
      if (title.includes('車輪餅') || title.includes('紅豆餅')) this.achievementManager?.addProgress('WHEEL_CAKE_BAKER', 1);
    };

    this.controller.onWetDriftSuccess = () => {
      if (this.gameMode.state !== 'DELIVERING') return;
      this.achievementManager?.addProgress('WET_LINE_DRIFTER', 1);
    };

    // 7. County System (7 Taiwanese Regional Modifiers & Weather FX)
    this.countySystem = new CountySystem(this.sound, this.boba, this.controller);
    this.countySystem.initWeather(this.scene);
    this.countySystem.onCountyChanged = (county) => {
      this.showCountyBanner(county);
      this.applyCountyNames(county);
      // County physics and time-of-day art direction must not overwrite one another.
      if (this.timeWeather) this.timeWeather.setMode(this.timeWeather.currentMode.id);
    };
    this.countySystem.setCounty('TAIPEI');

    // 8. Time & Atmosphere System (Dusk / Cyberpunk Midnight / Thunderstorm)
    this.timeWeather = new TimeWeatherSystem(this.scene, this.dirLight, this.ambient, this.sound);
    this.timeWeather.onModeChange = (mode) => {
      if (this.ui.btnWeather) this.ui.btnWeather.innerText = `${mode.name} (T)`;
      this.artDirection.setMode(mode, this.factory);
      this.city?.dressing?.setNeon(mode.neonMultiplier);
      this.postFx?.setMood({ night: !!mode.night, storm: !!mode.rain });
      this.city?.dressing?.setRain(!!mode.rain);
      this.controller.isStormWeather = !!mode.rain;
      this.controller.isTyphoonWeather = !!mode.typhoon;
    };
    this.timeWeather.setMode('DUSK');
    this.timeWeather.onLightningFlash = () => {
      this.triggerScreenFlash();
    };

    // 9. Achievement System (Taiwan Meme Milestones)
    this.achievementManager = new AchievementManager(this.sound);
    this.achievementManager.onUnlock = (ach) => {
      this.showAchievementToast(ach);
    };

    // 10. Multiplayer Networking System (Option A: WebRTC P2P & Option B: WebSocket Lobby)
    this.network = new NetworkManager(this.scene, this.factory, this.sound);
    this.network.onStatusChange = (status, text, mode) => {
      this.updateMultiplayerUI(status, text, mode);
    };
    this.network.onPeersUpdate = (peers) => {
      this.updateMultiplayerRoster(peers);
    };
    this.network.onToastMessage = (msg) => {
      this.showFineToast(msg, 'info');
    };

    // 11. Taiwan GTA Sandbox System (On-Foot Mode, Car Hijacking, Story Quests & Meme Horn)
    this.taiwanSandbox = new TaiwanSandboxSystem(
      this.scene,
      this.factory,
      this.sound,
      this.controller,
      this.traffic,
      this.gameMode
    );
    // Moving solids (traffic, pedestrians, the parked ride) for rider and walker.
    this.solids = new SolidBodies({ traffic: this.traffic, outerTraffic: this.outerTraffic, sandbox: this.taiwanSandbox });
    this.taiwanSandbox.solids = this.solids;
    // Taxi fares get their time from the street distance, as orders do.
    this.taiwanSandbox.routeMeters = (to, from) => this.gameMode.routeMeters?.(to, from) || 0;
    if (this.cityData.real) {
      // The story moves onto the real streets: same people and lines, real spots and road names.
      const planner = this.streetPlanner();
      const routePath = (a, b) => planner.plan(a, b);
      this.taiwanSandbox.useRealStreets(this.cityData.story, {
        routePath, routeLength: (a, b) => { const path = routePath(a, b); return path ? pathLength(path) : 0; }
      });
      this.initStreetErrands((a, b) => { const path = routePath(a, b); return path ? pathLength(path) : 0; });
    }
    this.tutorial = new TutorialGuide();
    this.taiwanSandbox.onSubtitle = (speaker, text, seconds) => this.tutorial.say(speaker, text, seconds);
    this.taiwanSandbox.onEnterStore = (store) => this.enterShop(store);
    // Riding into the curbside scooter row knocks it over like dominoes.
    const dressing = this.city?.dressing;
    if (dressing) {
      dressing.onDominoHit = (first) => {
        this.sound?.playTone?.(95 + Math.random() * 40, 0.12, 'square', 0.14);
        if (!first) return;
        this.controller.speed *= 0.55;
        this.controller.bumpJolt = Math.max(this.controller.bumpJolt || 0, 0.35);
        this.controller.cameraShakeImpulse = Math.max(this.controller.cameraShakeImpulse || 0, 0.3);
      };
      dressing.onDominoEnd = (count) => {
        this.grantChallengeReward(this.shift?.recordKnocked(count));
        if (count >= 2 && this.canScoreStunts()) this.gameMode.addCombo(`骨牌效應！撞倒 ${count} 台違停機車`, 80 * count);
        if (count >= 5) this.sound?.speak('哇靠！整排都倒了！');
      };
    }
    this.hudFocus = new HudFocus();
    this.policeRadio = new PoliceRadio({ say: (who, text, sec) => { this.sound?.playRadioSquelch?.(); return this.tutorial?.say(who, text, sec); } });
    this.streetChatter = new StreetChatter({ say: (who, text, sec) => this.tutorial?.say(who, text, sec) });
    this.roadsideView = new RoadsideView(this.scene);
    this.roadside = new RoadsideEvents({
      roads: this.cityData.roads,
      // Real districts know their road surface exactly (short pieces, odd junctions); use it there.
      isBlocked: (x, z) => !!this.cityData.isBuilding?.(x, z) || !!this.cityData.isRoad?.(x, z)
        || (this.cityData.colliders || []).some(c => x > c.minX - 0.6 && x < c.maxX + 0.6 && z > c.minZ - 0.6 && z < c.maxZ + 0.6),
      on: (type, e) => this.onRoadsideEvent(type, e)
    });
    this.buildStationDialog();
    if (this.cityData?.real && this.cityData.station) this.buildRealStation(this.cityData.station);
    this.welcomeArrival();
    this.story = new StoryDirector({ sandbox: this.taiwanSandbox, gameMode: this.gameMode, tutorial: this.tutorial, sound: this.sound, isHeld: () => !!this.menuUp });
    // The story objective is one more line of the order card, not a separate panel.
    if (this.story.dom?.objective) (document.querySelector('.mission-card') || this.leftStack)?.append(this.story.dom.objective);
    this.story.ringRace = this.ringRace;
    // A real district has the chapter when it has a lap; its start line is the chapter's goal.
    this.story.noRing = !this.ringRace;
    if (this.cityData.real && this.ringCheckpoints?.[0]) this.story.goals = { ch5_ring: { x: this.ringCheckpoints[0].x, z: this.ringCheckpoints[0].z, radius: 40 } };
    this.gameMode.rivalStage = () => this.story.rivalStage();
    this.story.onMilestone = id => this.achievementManager?.addProgress(id, 1);
    // Xiaomei's side story: Ming reacts to the second and third steps.
    this.taiwanSandbox.onXiaomeiArc = step => this.story.queueOnce({ 0: 'xiaomei_arc_open', 2: 'xiaomei_arc_2', 3: 'xiaomei_arc_3' }[step]);
    // The county's own quest: Ming has something to say about the local celebrity.
    this.taiwanSandbox.onStreetFavor = done => { this.story.queueOnce(favorReaction(done)); this.story.save?.(); };
    this.taiwanSandbox.onCountySpecial = q => { if (q.mingLine) (this.story.pending ??= []).push({ who: '表哥阿明（訊息）', text: q.mingLine }); };
    this.refreshQuickStartSub();
    if (this.ringRace) this.ringRace.onCheckpoint = (kind, index, record) => {
      const line = this.story.ringCheer(kind, index, record);
      if (line) this.tutorial?.say(line.who, line.text, 3.5);
    };
    this.story.weather = () => this.timeWeather?.currentMode;
    this.taiwanSandbox.weatherMode = () => this.timeWeather?.currentMode;

    // Apply initial equipped visual upgrades & character outfit styling
    if (this.shop) {
      this.controller.updateVisualUpgrades(this.shop.equipped, this.factory);
      this.taiwanSandbox.updateRiderOutfit(this.shop.equipped.outfit);
    }

    // Story lines follow the county picked before the sandbox existed.
    const startPlaces = storyPlaces(this.countySystem?.currentCounty?.id);
    if (!this.cityData.real) this.taiwanSandbox.setStoryPlaces(startPlaces);
    this.story.places = this.cityData.real ? this.taiwanSandbox.storyPlaces : startPlaces;
    // The ring chapter's words on a real district: its own lap and where that starts.
    if (this.cityData.real && this.ringCheckpoints?.[0]) Object.assign(this.story.places, { ring: this.ringCheckpoints[0].name.replace(/起點$/, ''), district: this.cityData.name });
  }

  setupUIEvents() {
    this.setupShift();
    let savedHud = 'minimal';
    try { savedHud = localStorage.getItem('formosa.hudMode') || 'minimal'; } catch (_) {}
    this.setHudMode(savedHud);
    document.querySelectorAll('.pause-quick-btn[data-proxy]').forEach(btn => {
      btn.addEventListener('click', () => {
        const source = document.getElementById(btn.dataset.proxy);
        if (!source) return;
        if (btn.dataset.resume) this.setPaused(false);
        source.click();
        this.refreshPauseQuickButtons();
      });
    });
    document.getElementById('btn-photo-mode')?.addEventListener('click', () => this.openPhotoMode());
    document.getElementById('btn-autores')?.addEventListener('click', () => {
      const on = !this.adaptiveRes.enabled;
      this.applyPixelRatio(this.adaptiveRes.setEnabled(on));
      try { localStorage.setItem('formosa.autoRes', on ? 'on' : 'off'); } catch (_) {}
      this.refreshPauseQuickButtons();
    });
    document.getElementById('btn-postfx')?.addEventListener('click', () => {
      const next = POSTFX_LEVELS[(POSTFX_LEVELS.indexOf(this.postFx.level) + 1) % POSTFX_LEVELS.length];
      this.postFx.setLevel(next);
      this.postFx.setMood({ night: !!this.timeWeather?.currentMode?.night, storm: !!this.timeWeather?.currentMode?.rain });
      try { localStorage.setItem('formosa.postfx', next); } catch (_) {}
      this.refreshPauseQuickButtons();
    });
    document.getElementById('btn-hud-mode')?.addEventListener('click', () => {
      this.setHudMode(this.hudMode === 'minimal' ? 'full' : 'minimal');
    });
    document.querySelectorAll('[data-play-mode]').forEach(button => {
      button.addEventListener('click', () => {
        this.selectedMode = button.dataset.playMode;
        document.querySelectorAll('[data-play-mode]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
        this.ui.btnStart.textContent = this.selectedMode === 'practice' ? '🛵 出發！自由練車' : '🛵 發動引擎！開始狂飆！';
      });
    });
    document.getElementById('btn-pause')?.addEventListener('click', () => this.setPaused(true));
    document.getElementById('btn-rotate-dismiss')?.addEventListener('click', () => document.body.classList.add('rotate-dismissed'));
    document.getElementById('btn-resume')?.addEventListener('click', () => this.setPaused(false));
    // Restart the story: asks once more on the same button before doing it.
    const btnStory = document.getElementById('btn-restart-story');
    const storyLabel = btnStory?.textContent;
    let storyArmed = 0;
    btnStory?.addEventListener('click', () => {
      clearTimeout(storyArmed);
      if (btnStory.dataset.armed) {
        delete btnStory.dataset.armed;
        this.story?.restart();
        btnStory.textContent = '✅ 劇情已重新開始，表哥等等會再打來';
        storyArmed = setTimeout(() => { btnStory.textContent = storyLabel; }, 3000);
        return;
      }
      btnStory.dataset.armed = '1';
      btnStory.textContent = '⚠️ 再按一次確認：主線從頭開始（收益與等級不變）';
      storyArmed = setTimeout(() => { delete btnStory.dataset.armed; btnStory.textContent = storyLabel; }, 4000);
    });
    this.ui.btnHudQuit?.addEventListener('click', () => this.setPaused(true));
    this.ui.btnReturnMenu?.addEventListener('click', () => this.returnToMainMenu());
    this.ui.btnQuitGame?.addEventListener('click', () => this.quitGame());
    this.ui.btnSummaryQuit?.addEventListener('click', () => this.returnToMainMenu());
    this.ui.btnGameoverQuit?.addEventListener('click', () => this.returnToMainMenu());
    this.ui.btnStartQuit?.addEventListener('click', () => this.quitGame());
    this.ui.btnStartQuit2?.addEventListener('click', () => this.quitGame());

    this.ui.btnExitCancel?.addEventListener('click', () => {
      this.sound?.playTone?.(350, 0.1, 'sine', 0.2);
      if (this.ui.modalExit) this.ui.modalExit.classList.add('hidden');
    });

    this.ui.btnExitTryClose?.addEventListener('click', () => {
      try {
        window.close();
      } catch (_) {}
      if (this.ui.exitCloseTip) this.ui.exitCloseTip.style.display = 'block';
    });

    // 2-Step Split Screen Navigation for Start Screen
    const startPage1 = document.getElementById('start-page-1');
    const startPage2 = document.getElementById('start-page-2');
    const tabStartStep1 = document.getElementById('tab-start-step1');
    const tabStartStep2 = document.getElementById('tab-start-step2');
    const summaryPill = document.getElementById('page2-config-summary');

    this.updateStartPageSummary = () => {
      const activeCounty = document.querySelector('.county-btn.active')?.textContent.replace(/\s+/g, ' ').trim() || '新北 / 台北';
      const activeVehicle = document.querySelector('.starter-card.active .starter-card-name')?.textContent.trim() || '勁戰四代 (125cc)';
      if (summaryPill) {
        summaryPill.textContent = `📍 預定出發：${activeCounty} ｜ 🛵 ${activeVehicle}`;
      }
      const launchVehEl = document.getElementById('launch-vehicle-name');
      if (launchVehEl) {
        launchVehEl.textContent = activeVehicle;
      }
    };

    this.showStartStep = (step) => {
      if (step === 1) {
        startPage1?.classList.remove('hidden');
        startPage2?.classList.add('hidden');
        tabStartStep1?.classList.add('active');
        tabStartStep1?.setAttribute('aria-selected', 'true');
        tabStartStep2?.classList.remove('active');
        tabStartStep2?.setAttribute('aria-selected', 'false');
      } else {
        this.updateStartPageSummary();
        startPage1?.classList.add('hidden');
        startPage2?.classList.remove('hidden');
        tabStartStep1?.classList.remove('active');
        tabStartStep1?.setAttribute('aria-selected', 'false');
        tabStartStep2?.classList.add('active');
        tabStartStep2?.setAttribute('aria-selected', 'true');
      }
    };

    document.getElementById('btn-goto-page2')?.addEventListener('click', () => this.showStartStep(2));
    // One-click start: default map/scooter/outfit, delivery mode.
    document.getElementById('btn-quick-start')?.addEventListener('click', () => {
      document.querySelector('[data-play-mode="delivery"]')?.click();
      this.ui.btnStart.click();
    });
    this.refreshQuickStartSub();
    document.getElementById('btn-goto-page1')?.addEventListener('click', () => this.showStartStep(1));
    tabStartStep1?.addEventListener('click', () => this.showStartStep(1));
    tabStartStep2?.addEventListener('click', () => this.showStartStep(2));
    window.addEventListener('blur', () => { if (this.running) this.setPaused(true); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.running) this.setPaused(true); });
    // 1. Mobile & Touch Screen Auto-Detection
    const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || (window.innerWidth <= 1024);
    if (isTouchDevice) {
      document.body.classList.add('touch-enabled');
      if (this.ui.btnToggleTouch) this.ui.btnToggleTouch.innerText = '📱 隱藏觸控';
    }

    if (this.ui.btnToggleTouch) {
      this.ui.btnToggleTouch.addEventListener('click', () => {
        document.body.classList.toggle('touch-enabled');
        const enabled = document.body.classList.contains('touch-enabled');
        this.ui.btnToggleTouch.innerText = enabled ? '📱 隱藏觸控' : '📱 觸控鍵盤';
      });
    }

    // 2. Drive Key Buttons (Steering, Gas, Brake, Reverse, Wheelie)
    document.querySelectorAll('[data-drive-key]').forEach(button => {
      const key = button.dataset.driveKey;
      const press = (e) => {
        if (e) e.preventDefault();
        button.classList.add('active');
        this.controller.keys[key] = true;
      };
      const release = (e) => {
        if (e) e.preventDefault();
        button.classList.remove('active');
        this.controller.keys[key] = false;
      };

      // Pointer events for desktop testing & mouse
      button.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try { button.setPointerCapture(e.pointerId); } catch (_) {}
        press();
      });
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);

      // Pointer events already cover touch; a second touch handler would double-fire.
      button.addEventListener('contextmenu', (e) => e.preventDefault());
    });

    // 3. Action Buttons (Horn & Vehicle Switch)
    document.querySelectorAll('[data-action]').forEach(button => {
      const act = button.dataset.action;
      const trigger = (e) => {
        if (e) e.preventDefault();
        button.classList.add('active');
        if (this.shopVisit?.active) {
          // Inside the shop only two buttons mean anything: leave and the menu.
          if (act === 'interact') this.leaveShop();
          else if (act === 'pause') this.setPaused(true);
        } else if (act === 'horn') {
          this.sound?.hornDown?.();
          this.controller.hornPressed = true;
          this.network?.broadcastHorn();
        } else if (act === 'vehicle') {
          this.cycleVehicle();
        } else if (act === 'pause') {
          this.setPaused(true);
        } else if (act === 'interact') {
          this.taiwanSandbox?.touchInteract();
        }
        setTimeout(() => button.classList.remove('active'), 180);
      };

      button.addEventListener('pointerdown', trigger);
      button.addEventListener('pointerup', () => { if (act === 'horn') { this.controller.hornPressed = false; this.sound?.hornUp?.(); } });
      button.addEventListener('pointercancel', () => { if (act === 'horn') { this.controller.hornPressed = false; this.sound?.hornUp?.(); } });
      button.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    this.ui.btnStart.addEventListener('click', () => {
      if (this.arrivalToast) { const text = this.arrivalToast; this.arrivalToast = null; setTimeout(() => this.showOuterToast(text), 1200); }
      this.sound.init();
      this.sound.startBGM();
      this.ui.startModal.classList.add('hidden');
      this.applyShiftRules(this.selectedMode !== 'practice');
      this.controller.reset(this.cityData.bobaShop.x, this.cityData.bobaShop.z, this.cityData.startHeading || 0);
      this.traffic?.greenWave?.(this.cityData.bobaShop.z, Math.cos(this.cityData.startHeading || 0) >= 0 ? 1 : -1);
      this.gameMode.initMissions(this.cityData.destinations, this.shopStart());
      this.streetLife.reset();
      this.running = true;
      this.gameMode.startDelivery(this.selectedMode);
      if (this.selectedMode !== 'practice') {
        this.shift.start();
        this.shiftXp = 0;
        this.shiftStartLevel = this.career.level.level;
      }
      if (this.selectedMode !== 'practice') {
        if (TaiwanSandboxSystem.hasCompletedPrologue()) {
          this.taiwanSandbox?.startOnScooter();
          // Ming's $500 is a one-time gift now that the wallet persists.
          if (!this.career.starterCash) this.gameMode.totalEarnings += 500;
        } else {
          // Real districts start wherever their shop is; the avenue keeps its own spot.
          if (this.cityData.real) this.taiwanSandbox?.initPrologue(this.shopStart(), (x, z) => !!this.cityData.isBuilding?.(x, z));
          else this.taiwanSandbox?.initPrologue();
        }
        this.career.starterCash = true;
        this.saveCareer();
      }
      this.updateCamera(1);
      this.updateHUD();
    });

    this.ui.btnNext.addEventListener('click', () => {
      this.ui.summaryModal.classList.add('hidden');
      this.gameMode.nextOrder();
    });

    this.ui.btnRetry.addEventListener('click', () => {
      this.ui.gameoverModal?.classList.add('hidden');
      if (this.shift.active) {
        // The shift goes on: drop the failed order, keep riding from here.
        this.boba.reset();
        this.gameMode.nextOrder();
        return;
      }
      this.controller.reset(this.cityData.bobaShop.x, this.cityData.bobaShop.z, this.cityData.startHeading || 0);
      this.traffic?.greenWave?.(this.cityData.bobaShop.z, Math.cos(this.cityData.startHeading || 0) >= 0 ? 1 : -1);
      this.boba.reset();
      this.gameMode.initMissions(this.cityData.destinations, this.shopStart());
      this.streetLife.reset();
      this.gameMode.startDelivery();
      this.updateHUD();
    });

    this.ui.btnHorn.addEventListener('click', () => {
      this.sound.init();
      this.taiwanSandbox?.triggerMemeHorn();
      this.network?.broadcastHorn();
    });

    this.ui.btnCam.addEventListener('click', () => {
      this.toggleCamera();
    });

    this.ui.btnWeather?.addEventListener('click', () => {
      this.timeWeather?.nextMode();
    });

    this.ui.btnShop.addEventListener('click', () => {
      this.openShop();
    });

    this.ui.btnCloseShop.addEventListener('click', () => {
      this.ui.shopModal.classList.add('hidden');
      this.controller.keys = {};
    });

    // Starter Vehicle Card Selector Click
    const starterCards = document.querySelectorAll('.starter-card');
    starterCards.forEach(card => {
      card.addEventListener('click', () => {
        const vid = card.getAttribute('data-vehicle');
        if (!this.career.isUnlocked('vehicle', vid)) return this.showLockedHint('vehicle', vid);
        starterCards.forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        this.shop.equipped.vehicle = vid;
        this.shop.applyUpgrades();
        this.controller.updateVisualUpgrades(this.shop.equipped, this.factory);
        this.sound?.playUpgradeChime();
        this.updateHUD();
      });
    });

    // Starter Character Outfit Card Selector Click
    const outfitCards = document.querySelectorAll('.outfit-card');
    const currentOutfitId = this.shop?.equipped?.outfit || 'courier';
    outfitCards.forEach(card => {
      const oid = card.getAttribute('data-outfit');
      if (oid === currentOutfitId) {
        card.classList.add('active');
        card.setAttribute('aria-checked', 'true');
      } else {
        card.classList.remove('active');
        card.setAttribute('aria-checked', 'false');
      }
      card.addEventListener('click', () => {
        const selectedOid = card.getAttribute('data-outfit');
        if (!this.career.isUnlocked('outfit', selectedOid)) return this.showLockedHint('outfit', selectedOid);
        outfitCards.forEach(c => {
          c.classList.remove('active');
          c.setAttribute('aria-checked', 'false');
        });
        card.classList.add('active');
        card.setAttribute('aria-checked', 'true');
        if (this.shop) {
          this.shop.buyOrEquip('outfit', selectedOid, this.gameMode?.totalEarnings || 0);
        }
        this.controller?.updateVisualUpgrades(this.shop.equipped, this.factory);
        this.taiwanSandbox?.updateRiderOutfit(selectedOid);
        this.sound?.playUpgradeChime();
      });
    });

    window.addEventListener('keydown', (e) => {
      if (isTypingTarget(e.target)) return;
      if (e.repeat) return;
      // Enter/Space takes the main action of an open result dialog, so riders
      // can chain orders without reaching for the mouse.
      if (e.key === 'Enter' || e.key === ' ') {
        const btn = this.resultDialogAction();
        if (btn) { e.preventDefault(); btn.click(); return; }
      }
      if (e.key.toLowerCase() === 'm') { e.preventDefault(); this.worldMap.toggle(); return; }
      if (this.mapOpen) {
        if (e.key === 'Escape') { e.preventDefault(); this.worldMap.close(); }
        return;
      }
      if (this.stationOpen) {
        if (e.key === 'Escape') { e.preventDefault(); this.closeStationDialog(); }
        return;
      }
      if (this.shopVisit?.active) {
        const key = e.key.toLowerCase();
        if (this.paused) { if (key === 'escape') { e.preventDefault(); this.setPaused(false); } return; }
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) { e.preventDefault(); this.controller.keys[key] = true; return; }
        if (key === 'escape') { e.preventDefault(); this.leaveShop(); return; }
        if (key === 'e' || key === 'enter') { e.preventDefault(); if (this.shopVisit.zone === 'door') this.leaveShop(); return; }
        if (/^[1-9]$/.test(key)) { e.preventDefault(); this.buyAtCounter(key); }
        return;
      }
      if (this.photo?.active) {
        const key = e.key.toLowerCase();
        if (['w', 'a', 's', 'd', 'q', 'e', 'z', 'x', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) { e.preventDefault(); this.controller.keys[key] = true; return; }
        if (key === 't') { e.preventDefault(); this.timeWeather?.nextMode(); return; }
        if (key === 'enter' || key === ' ') { e.preventDefault(); this.photoWanted = true; return; }
        if (key === 'escape' || key === 'p') { e.preventDefault(); this.closePhotoMode(); }
        return;
      }
      if (this.deck?.active) {
        const key = e.key.toLowerCase();
        if (['a', 'd', 'arrowleft', 'arrowright'].includes(key)) { this.controller.keys[key] = true; return; }
        if (['escape', 'e', 'enter', ' '].includes(key)) { e.preventDefault(); this.closeDeck(); }
        return;
      }
      if (e.key === 'Escape') {
        if (this.ui.modalExit && !this.ui.modalExit.classList.contains('hidden')) {
          e.preventDefault();
          this.sound?.playTone?.(350, 0.1, 'sine', 0.2);
          this.ui.modalExit.classList.add('hidden');
          return;
        }
      }
      if (e.key === 'Escape' && this.running) {
        e.preventDefault();
        if (this.gameMode?.state === 'GAME_OVER' || this.gameMode?.state === 'SUMMARY') return;
        if (!this.ui.shopModal.classList.contains('hidden')) {
          this.ui.shopModal.classList.add('hidden');
          this.controller.keys = {};
        } else this.setPaused(!this.paused);
        return;
      }
      if (e.key.toLowerCase() === 'c') {
        this.toggleCamera();
      }
      if (e.key.toLowerCase() === 'i') {
        this.setHudMode(this.hudMode === 'minimal' ? 'full' : 'minimal');
        this.showComboPopup(this.hudMode === 'minimal' ? '介面：精簡' : '介面：完整', 0);
      }
      if (e.key.toLowerCase() === 't') {
        this.timeWeather?.nextMode();
      }
      if (e.key.toLowerCase() === 'v') {
        this.cycleVehicle();
      }
      if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        this.taiwanSandbox?.cycleRadio();
      }
      if (e.key === 'Backspace') {
        this.controller.reset(0, this.controller.position.z, Math.cos(this.controller.heading) >= 0 ? 0 : Math.PI);
      }
      if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        this.taiwanSandbox?.handleHijackOrDismount();
      }
      if (e.key.toLowerCase() === 'h') {
        e.preventDefault();
        this.taiwanSandbox?.triggerMemeHorn();
      }
      if (e.key.toLowerCase() === 'e') {
        e.preventDefault();
        const onFoot = this.taiwanSandbox?.playerMode === 'on_foot';
        const here = onFoot ? this.taiwanSandbox.footPos : this.controller.position;
        if (this.running && !this.taiwanSandbox?.prologueActive && this.stationGate?.inZone(here)) this.openStationDialog();
        else if (this.running && !this.taiwanSandbox?.prologueActive && this.templeGate?.inZone(here)) this.enterTemple();
        else this.taiwanSandbox?.handleInteractKey();
      }
    });

    document.getElementById('btn-handling').addEventListener('click', (e) => {
      const comfort = this.controller.handlingMode !== 'comfort';
      this.controller.handlingMode = comfort ? 'comfort' : 'sport';
      e.currentTarget.textContent = comfort ? '操控：穩定輔助' : '操控：街機挑戰';
      e.currentTarget.setAttribute('aria-pressed', String(comfort));
    });

    const motionButton = document.getElementById('btn-camera-motion');
    const updateMotionLabel = () => {
      const comfort = this.cameraMotion === 'comfort';
      motionButton.textContent = comfort ? '鏡頭：舒適 · 固定視野、不晃動' : '鏡頭：動感 · 速度變焦、路面震動';
      motionButton.setAttribute('aria-pressed', String(comfort));
    };
    updateMotionLabel();
    motionButton.addEventListener('click', () => {
      this.cameraMotion = this.cameraMotion === 'comfort' ? 'dynamic' : 'comfort';
      this.cameraJolt = 0;
      try { localStorage.setItem('formosa.cameraMotion', this.cameraMotion); } catch (_) {}
      updateMotionLabel();
    });

    this.ui.btnMute.addEventListener('click', () => {
      const isMuted = this.sound.toggleMute();
      this.ui.btnMute.innerText = isMuted ? '🔇 靜音中' : '🔊 聲音開';
    });
    if (this.sound.muted) this.ui.btnMute.innerText = '🔇 靜音中';
    // Menu buttons click softly; the first click also unlocks audio on the start screen.
    document.addEventListener('pointerdown', (e) => {
      const btn = e.target?.closest?.('button, .pause-quick-btn, [role="tab"]');
      if (!btn || btn.closest('.touch-btn, [data-action]') || btn.disabled) return;
      if (!this.sound.initialized) this.sound.init();
      this.sound.playUiClick?.();
    }, true);
    this.buildVolumeControls();

    this.ui.btnReset.addEventListener('click', () => {
      this.controller.reset(0, this.controller.position.z, Math.cos(this.controller.heading) >= 0 ? 0 : Math.PI);
    });

    // Choose the region before departure; return to the menu to change it.
    const countyBtns = this.ui.countyPills?.querySelectorAll('.county-btn');
    countyBtns?.forEach(btn => {
      btn.addEventListener('click', () => {
        if (this.ui.startModal.classList.contains('hidden')) return;
        this.chooseCounty(btn.getAttribute('data-county'));
      });
    });
  }

  showCountyBanner(county) {
    if (!this.ui.countyBanner) return;
    this.ui.countyBannerName.innerText = county.name;
    this.ui.countyBannerTitle.innerText = county.title;
    this.ui.countyBannerTag.innerText = county.tagline;
    this.ui.countyBanner.classList.remove('hidden');

    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      this.ui.countyBanner.classList.add('hidden');
    }, 3800);
  }

  // The touch context button reads 下車 / 上車 / 對話 for what F or E would do here.
  updateTouchInteract() {
    this.touchInteractBtn ||= document.querySelector('.touch-interact');
    const label = this.shopVisit?.active ? (this.shopVisit.room?.kind === 'temple' ? '🚪 走出廟門' : '🚪 離開店裡') : this.taiwanSandbox?.touchInteractLabel?.();
    if (this.touchInteractBtn && label && this.touchInteractBtn.textContent !== label) this.touchInteractBtn.textContent = label;
  }

  // Minimal HUD: optional panels show only while they matter (see HudFocus).
  updateHudFocus(dt, active) {
    if (!this.hudFocusEls) {
      this.hudFocusEls = {
        money: document.querySelector('.score-card'),
        cargo: document.querySelector('.bottom-left'),
        keyHint: document.querySelector('.minimal-hint')
      };
    }
    const ring = this.ringRace;
    const start = this.ringCheckpoints?.[0];
    const pos = this.controller.position;
    const show = this.hudFocus.update(dt, {
      riding: active,
      earnings: this.gameMode.totalEarnings,
      cargoPct: Math.min(this.boba.getStat1Pct() ?? 100, this.boba.getStat2Pct() ?? 100),
      shiftActive: !!this.shift?.active,
      shiftRemaining: this.shift?.remaining ?? Infinity,
      shiftGoal: this.shift?.active ? `${this.shift.challengeProgress}/${this.shift.challengeDone}` : '',
      ringActive: !!ring?.active,
      ringDist: start ? Math.hypot(pos.x - start.x, pos.z - start.z) : Infinity
    });
    const els = { ...this.hudFocusEls, shift: this.shiftClock, ring: ring?.hud };
    for (const key of Object.keys(show)) els[key]?.classList.toggle('hud-show', show[key]);
  }

  // Primary button of the order summary, failed order or shift report, if one is open.
  resultDialogAction() {
    const open = (el) => el && !el.classList.contains('hidden');
    if (open(this.ui.summaryModal)) return this.ui.btnNext;
    if (open(this.ui.gameoverModal)) return this.ui.btnRetry;
    if (open(this.ui.shiftModal)) return document.getElementById('btn-shift-again');
    return null;
  }

  setPaused(paused) {
    if (paused && (this.gameMode?.state === 'GAME_OVER' || this.gameMode?.state === 'SUMMARY')) return;
    this.paused = paused;
    this.controller.keys = {};
    this.controller.hornPressed = false;
    this.sound?.hornUp?.();
    document.querySelectorAll('.touch-btn.active').forEach(b => b.classList.remove('active'));
    document.getElementById('pause-modal').classList.toggle('hidden', !paused);
    if (paused) {
      this.sound.updateEngine(0, false);
      this.refreshPauseQuickButtons();
      this.refreshPausePlace();
    }
  }

  // Minimal HUD keeps only what is needed while riding; full restores every panel.
  setHudMode(mode) {
    this.hudMode = mode;
    document.body.classList.toggle('hud-minimal', mode === 'minimal');
    try { localStorage.setItem('formosa.hudMode', mode); } catch (_) {}
    this.refreshPauseQuickButtons();
  }

  refreshPauseQuickButtons() {
    document.querySelectorAll('.pause-quick-btn[data-proxy]').forEach(btn => {
      if (btn.dataset.resume) return;
      const source = document.getElementById(btn.dataset.proxy);
      btn.textContent = source ? source.textContent.trim() : '';
      btn.hidden = !source;
    });
    const fxBtn = document.getElementById('btn-postfx');
    if (fxBtn && this.postFx) fxBtn.textContent = `🎨 畫質：${POSTFX_LABELS[this.postFx.level]}`;
    const resBtn = document.getElementById('btn-autores');
    if (resBtn && this.adaptiveRes) resBtn.textContent = this.adaptiveRes.enabled
      ? `📐 自動解析度：開（目前 ${this.adaptiveRes.percent}%）`
      : '📐 自動解析度：關（固定最高）';
    const hudBtn = document.getElementById('btn-hud-mode');
    if (hudBtn) hudBtn.textContent = this.hudMode === 'minimal' ? '🧩 介面：精簡 (I)' : '🧩 介面：完整 (I)';
  }

  // Shows a minimal-HUD panel briefly (district/road changes), like a GTA location card.
  flashHudPanel(el, ms = 4000) {
    if (!el) return;
    el.classList.add('hud-flash');
    clearTimeout(el.hudFlashTimer);
    el.hudFlashTimer = setTimeout(() => el.classList.remove('hud-flash'), ms);
  }

  returnToMainMenu() {
    this.saveCareer();
    this.refreshGearLocks();
    this.shift.active = false;
    this.gameMode.forcedCargoId = null;
    this.ui.shiftModal?.classList.add('hidden');
    this.renderDailyChallengeLine();
    this.running = false;
    this.setPaused(false);
    this.gameMode.state = 'START';
    this.ui.startModal?.classList.remove('hidden');
    this.ui.summaryModal?.classList.add('hidden');
    this.ui.gameoverModal?.classList.add('hidden');
    if (this.ui.shopModal) this.ui.shopModal.classList.add('hidden');
    if (this.ui.mpModal) this.ui.mpModal.classList.add('hidden');
    this.sound.stopBGM();
    this.sound.updateEngine(0, false);
    if (this.cityData?.bobaShop) {
      this.controller.reset(this.cityData.bobaShop.x, this.cityData.bobaShop.z, this.cityData.startHeading || 0);
      this.traffic?.greenWave?.(this.cityData.bobaShop.z, Math.cos(this.cityData.startHeading || 0) >= 0 ? 1 : -1);
    }
    this.showStartStep?.(1);
    this.updateHUD();
  }

  quitGame() {
    this.sound?.playTone?.(180, 0.25, 'triangle', 0.25);
    try {
      window.close();
    } catch (_) {}
    if (this.ui.modalExit) {
      this.ui.modalExit.classList.remove('hidden');
      if (this.ui.exitCloseTip) this.ui.exitCloseTip.style.display = 'none';
    }
  }

  toggleCamera() {
    this.cameraMode = this.cameraMode === 'chase' ? 'hood' : 'chase';
  }

  cycleVehicle() {
    if (!this.shop) return;
    const vids = ['cygnus', 'haomai', 'many', 'bike_naked', 'bike_sport', 'bike_cruiser', 'vespa', 'gas_tank', 'breeze50', 'wolf125'].filter(v => this.career.isUnlocked('vehicle', v));
    const currentIdx = vids.indexOf(this.shop.equipped.vehicle);
    const nextVid = vids[(currentIdx + 1) % vids.length];
    this.shop.equipped.vehicle = nextVid;
    this.shop.applyUpgrades();
    this.controller.updateVisualUpgrades(this.shop.equipped, this.factory);
    this.sound?.playUpgradeChime();
    this.showComboPopup(`神車切換：${this.shop.getVehicleName()}`, 300);
    this.updateHUD();

    // Synchronize starter screen cards if visible
    const starterCards = document.querySelectorAll('.starter-card');
    starterCards.forEach(c => {
      c.classList.toggle('active', c.getAttribute('data-vehicle') === nextVid);
    });
  }

  triggerVisorSplash() {
    this.ui.visorOverlay.classList.add('active');
    this.ui.wiperArm.classList.add('wiping');

    setTimeout(() => {
      this.ui.visorOverlay.classList.remove('active');
      this.ui.wiperArm.classList.remove('wiping');
    }, 700);
  }

  triggerEggYolkSplash() {
    const eggOverlay = document.getElementById('egg-overlay');
    if (!eggOverlay) return;
    eggOverlay.classList.add('active');
    setTimeout(() => {
      eggOverlay.classList.remove('active');
    }, 1800);
  }

  showComboPopup(title, pts, mult = 1) {
    if (this.suppressComboBadge) return;
    // Once a chain is running its tricks show on the chain meter, not as badges.
    if (mult !== undefined && this.gameMode?.chainCount >= 2) {
      this.lastTrick = comboBadgeText(title, pts);
      return;
    }
    const box = this.ui.comboContainer;
    const badge = document.createElement('div');
    badge.className = 'combo-badge';
    badge.innerText = comboBadgeText(title, pts, mult);
    this.notices.push({
      show: () => {
        while (box.childElementCount >= MAX_COMBO_BADGES) box.firstElementChild.remove();
        box.appendChild(badge);
      },
      hide: () => badge.remove(),
      seconds: 1.2
    });
  }

  onChainBeat(mult) {
    const motion = cameraProfile(this.cameraMotion);
    if (motion.shake > 0) this.cameraJolt = Math.max(this.cameraJolt, (0.12 + mult * 0.04) * motion.shake);
    if (mult === 3 || mult === 5) {
      this.slowMoTimer = 0.3;
      this.sound?.speak(mult === 5 ? '五倍！炸街之神！' : '三倍！手感發燙！');
    }
  }

  showChainResult(type, { count, bank, cash = 0 }) {
    const badge = document.createElement('div');
    badge.className = `chain-result chain-result-${type}`;
    badge.innerText = type === 'cashout'
      ? `${count} 連段炸街成功！ +${bank} 分 · 賞金 $${cash}`
      : `摔車！${count} 連段中斷 · 損失 ${bank} 分`;
    this.ui.comboContainer.appendChild(badge);
    if (type === 'broken') {
      this.sound?.playTone?.(140, 0.35, 'sawtooth', 0.2);
      this.ui.chainVignette?.classList.remove('chain-broken');
      void this.ui.chainVignette?.offsetWidth;
      this.ui.chainVignette?.classList.add('chain-broken');
    }
    if (type === 'cashout' && count >= 5) this.sound?.speak(`${count} 連段！炸街之王！`);
    setTimeout(() => badge.remove(), 2000);
  }

  // ---------- 外送班表 (timed shift + daily challenge) ----------
  setupShift() {
    this.shift = new ShiftManager();
    this.shift.onEnd = report => this.showShiftReport(report);
    this.ui.shiftModal = document.getElementById('shift-modal');
    this.shiftClock = document.createElement('div');
    this.shiftClock.className = 'shift-clock hidden';
    document.getElementById('hud-container')?.appendChild(this.shiftClock);
    document.getElementById('btn-shift-again')?.addEventListener('click', () => this.startNextShift());
    document.getElementById('btn-shift-menu')?.addEventListener('click', () => this.returnToMainMenu());
    this.renderDailyChallengeLine();
    this.renderCareerStrip();
    this.refreshGearLocks();
    // Keep the wallet if the tab is closed mid-shift.
    const persist = () => this.saveCareer();
    window.addEventListener('pagehide', persist);
    document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
  }

  // Daily challenge modifiers (weather / pinned cargo) apply to shifts only.
  applyShiftRules(isShift) {
    const ch = this.shift.challenge;
    this.gameMode.forcedCargoId = isShift ? ch.cargo || null : null;
    if (isShift && ch.weather) this.timeWeather?.setMode(ch.weather);
  }

  // Where every shift begins: at the tea shop, facing +Z up the main avenue.
  shopStart() {
    this.hookTurnsCut = 0;
    this.redLightsRun = 0; // a new shift starts with one red-light warning again
    this.signalLastPos = null;
    return { x: this.cityData.bobaShop.x, z: this.cityData.bobaShop.z, heading: this.cityData.startHeading || 0 };
  }

  startNextShift() {
    this.ui.shiftModal?.classList.add('hidden');
    this.applyShiftRules(true);
    this.controller.reset(this.cityData.bobaShop.x, this.cityData.bobaShop.z, this.cityData.startHeading || 0);
    this.traffic?.greenWave?.(this.cityData.bobaShop.z, Math.cos(this.cityData.startHeading || 0) >= 0 ? 1 : -1);
    this.boba.reset();
    this.gameMode.initMissions(this.cityData.destinations, this.shopStart());
    this.streetLife.reset();
    this.gameMode.startDelivery('delivery');
    this.shift.start();
    this.shiftXp = 0;
    this.shiftStartLevel = this.career.level.level;
    this.updateHUD();
  }

  grantChallengeReward(reward) {
    if (!reward) return;
    this.gameMode.totalEarnings += reward;
    this.shiftXp = (this.shiftXp || 0) + XP.challenge;
    this.career.addXp(XP.challenge);
    this.saveCareer();
    this.showComboPopup(`📅 今日挑戰「${this.shift.challenge.title}」完成！ 獎金 +$${reward}`, 0);
    this.sound?.playCelebrationChime?.();
    this.sound?.speak('今日挑戰完成！');
  }

  updateShiftHud() {
    const on = this.shift.active && this.gameMode.state !== 'START';
    this.shiftClock.classList.toggle('hidden', !on);
    if (!on) return;
    const ch = this.shift.challenge;
    this.shiftClock.textContent = `🕐 班表 ${this.shift.clockText()} · ${challengeLabel(ch, this.shift.challengeProgress, this.shift.challengeDone)}`;
    this.shiftClock.classList.toggle('shift-clock-urgent', this.shift.remaining <= 30);
  }

  showShiftReport(r) {
    this.gameMode.state = 'SHIFT_END';
    if (this.gameMode.navArrow) this.gameMode.navArrow.visible = false;
    this.gameMode.resetChain?.();
    this.ui.summaryModal?.classList.add('hidden');
    this.ui.gameoverModal?.classList.add('hidden');
    this.sound?.updateEngine(0, false);
    this.sound?.playCelebrationChime?.();
    this.sound?.speak(`下班囉！今天賺了 ${r.earnings} 元！`);
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('shift-rank', r.title);
    set('shift-title', shiftRemark(r));
    set('shift-earnings', `$${r.earnings}`);
    set('shift-orders', r.orders);
    set('shift-stars', r.orders ? `${r.avgStars.toFixed(1)} ★` : '—');
    set('shift-chain', r.bestChain);
    set('shift-knocked', r.knocked);
    set('shift-fails', r.fails);
    const recs = [];
    if (r.records.earnings && r.earnings > 0) recs.push(`🏆 收入新紀錄（前次最佳 $${r.best.earnings}）`);
    if (r.records.orders && r.orders > 0) recs.push('🏆 單數新紀錄');
    if (r.records.bestChain && r.bestChain > 0) recs.push('🏆 連段新紀錄');
    set('shift-records', recs.join('　') || `個人最佳：$${Math.max(r.best.earnings, r.earnings)} · ${Math.max(r.best.orders, r.orders)} 單`);
    set('shift-challenge', `📅 ${challengeLabel(r.challenge, r.challengeProgress, r.challengeDone)}`);
    const endXp = XP.shift(r.earnings);
    this.career.addXp(endXp);
    this.shiftXp = (this.shiftXp || 0) + endXp;
    this.saveCareer();
    const lv = this.career.level;
    const levelUp = lv.level > (this.shiftStartLevel || lv.level);
    set('shift-xp', `+${this.shiftXp} XP · Lv.${lv.level} ${lv.title}` + (levelUp ? `　🎉 從 Lv.${this.shiftStartLevel} 升到 Lv.${lv.level}！` : ''));
    const xpBar = document.getElementById('shift-xp-bar');
    if (xpBar) xpBar.style.width = `${Math.round(this.career.progress * 100)}%`;
    this.ui.shiftModal?.classList.remove('hidden');
    this.renderDailyChallengeLine();
    this.renderCareerStrip();
  }

  // ---------- Career: persistent wallet + courier level ----------
  saveCareer() {
    this.career?.save(this.shop, this.gameMode.totalEarnings);
    this.renderCareerStrip();
  }

  gearName(category, id) {
    return this.shop.items[category]?.find(i => i.id === id)?.name || id;
  }

  announceLevelUp(lv) {
    this.career.refreshUnlocks(this.shop);
    const names = lv.unlocks.map(([c, id]) => this.gearName(c, id));
    this.showComboPopup(`🎉 升級 Lv.${lv.level}「${lv.title}」${names.length ? `・解鎖 ${names.join('、')}` : ''}`, 0);
    this.sound?.playCelebrationChime?.();
    this.sound?.speak(`升級了！你現在是${lv.title}！`);
    this.refreshGearLocks();
  }

  showLockedHint(category, id) {
    this.sound?.playTone?.(220, 0.12, 'square', 0.12);
    this.showComboPopup(`🔒 ${this.gearName(category, id)}：外送員 Lv.${unlockLevel(category, id)} 解鎖`, 0);
  }

  // Lock badges on the start screen's scooter and outfit cards.
  refreshGearLocks() {
    for (const [selector, attr, cat] of [['.starter-card', 'data-vehicle', 'vehicle'], ['.outfit-card', 'data-outfit', 'outfit']]) {
      document.querySelectorAll(selector).forEach(card => {
        const id = card.getAttribute(attr);
        const locked = !this.career.isUnlocked(cat, id);
        card.classList.toggle('locked', locked);
        if (locked) card.dataset.lock = `🔒 Lv.${unlockLevel(cat, id)} 解鎖`;
        card.classList.toggle('active', this.shop.equipped[cat] === id);
      });
    }
  }

  renderCareerStrip() {
    const el = document.getElementById('career-strip');
    if (!el || !this.career) return;
    const c = this.career, lv = c.level, next = c.next;
    const nextUnlock = next?.unlocks.length ? `下一個解鎖（Lv.${next.level}）：${next.unlocks.map(([cat, id]) => this.gearName(cat, id)).join('、')}` : next ? `下一級：Lv.${next.level}` : '已達最高等級';
    el.querySelector('.career-level').textContent = `Lv.${lv.level} ${lv.title}`;
    el.querySelector('.career-bar-fill').style.width = `${Math.round(c.progress * 100)}%`;
    el.querySelector('.career-xp').textContent = next ? `${c.xp - lv.xp} / ${next.xp - lv.xp} XP` : `${c.xp} XP`;
    el.querySelector('.career-wallet').textContent = `錢包 $${this.gameMode.totalEarnings.toLocaleString()}`;
    el.querySelector('.career-next').textContent = nextUnlock;
  }

  renderDailyChallengeLine() {
    const el = document.getElementById('daily-challenge-line');
    if (!el || !this.shift) return;
    const ch = this.shift.challenge;
    el.textContent = this.shift.isChallengeDoneToday()
      ? `📅 今日挑戰 ✅ 已完成，明天再來！`
      : `📅 今日挑戰：${ch.desc} · 獎金 $${ch.reward}`;
  }

  // Riding stunts only count while actually on a vehicle outside the on-foot prologue.
  // Tricks only count once the rider is properly under way: the first metres after
  // getting on pass parked trucks and taxis that used to hand out combos for free.
  canScoreStunts() {
    const sb = this.taiwanSandbox;
    return this.gameMode.state === 'DELIVERING' && !sb?.prologueActive && sb?.playerMode !== 'on_foot'
      && (this.rideDistance || 0) >= RIDE_WARMUP_METRES;
  }

  // Order-type line under the order card: rush tag, multi-drop stop count, rival race bar.
  updateOrderTypeHud() {
    const gm = this.gameMode, el = this.orderTypeEl;
    if (!el) return;
    const type = gm.orderType;
    const show = gm.state === 'DELIVERING' && type && type.id !== 'normal';
    el.classList.toggle('hidden', !show);
    if (!show) { this.sound?.updateRace?.(null); return; }
    let text = `${type.badge} ${type.label}`;
    if (type.id === 'multi') text += ` · 第 ${gm.stopIdx + 1} / ${gm.stops.length} 站`;
    if (type.id === 'rush') text += ' · 小費 ×2';
    el.firstChild.textContent = text;
    const race = el.querySelector('.race-bars');
    race.classList.toggle('hidden', type.id !== 'rival');
    if (type.id === 'rival' && gm.currentTarget) {
      const p = this.controller.position, t = gm.currentTarget.pos;
      const dist = Math.hypot(p.x - t.x, p.z - t.z);
      this.raceStartDist = gm.rival?.elapsed < 0.2 || !this.raceStartDist ? Math.max(dist, 1) : this.raceStartDist;
      const mine = Math.max(0, Math.min(1, 1 - dist / this.raceStartDist));
      race.querySelector('.race-you').style.width = `${mine * 100}%`;
      race.querySelector('.race-rival').style.width = `${gm.rivalProgress * 100}%`;
      this.sound?.updateRace?.(mine, gm.rivalProgress);
      // The race bar names who it is against (same label, no new element).
      const label = race.querySelectorAll('.race-row > span')[1], name = gm.rival?.who?.name.split('・').pop() || '對手';
      if (label && label.textContent !== name) label.textContent = name;
    } else this.sound?.updateRace?.(null);
  }

  updateChainMeter() {
    const gm = this.gameMode;
    const meter = this.ui.chainMeter;
    if (!meter) return;
    const show = gm.state === 'DELIVERING' && gm.chainCount >= 2;
    if (this.ui.chainVignette) {
      this.ui.chainVignette.dataset.tier = !show ? '0' : gm.comboMultiplier >= 3 ? '2' : '1';
    }
    meter.classList.toggle('hidden', !show);
    if (!show) return;
    this.ui.chainMult.textContent = `×${gm.comboMultiplier}`;
    this.ui.chainInfo.textContent = `${gm.chainCount} 連段 · 待入袋 +${gm.chainBank}` + (this.lastTrick ? `　${this.lastTrick}` : '');
    this.ui.chainBar.style.width = `${Math.max(0, gm.chainTimer / gm.chainWindow) * 100}%`;
    meter.classList.toggle('chain-hot', gm.comboMultiplier >= 3);
  }

  showOrderCardPopup(order) {
    if (!this.ui.orderCardPopup) return;
    if (this.ui.orderCardCustomer) this.ui.orderCardCustomer.innerText = order.customer;
    if (this.ui.orderCardCargo) this.ui.orderCardCargo.innerText = `${order.cargo.icon} ${order.cargo.name}`;
    if (this.ui.orderCardBonus) this.ui.orderCardBonus.innerText = `加碼 +$${order.bonus}`;
    const badge = document.querySelector('.order-card-badge');
    const type = order.orderType;
    if (badge) badge.textContent = type && type.id !== 'normal' ? `${type.badge} ${type.label}・${type.desc}` : '📱 熊貓外送新單推播';
    this.ui.orderCardPopup.classList.toggle('order-special', !!type && type.id !== 'normal');
    if (this.ui.orderCardNote) this.ui.orderCardNote.innerText = `「${order.note}」`;

    this.ui.orderCardPopup.classList.remove('hidden');
    document.body.classList.add('order-popup-open');
    requestAnimationFrame(() => {
      this.ui.orderCardPopup.classList.add('animate-in');
    });

    if (this.orderCardTimer) clearTimeout(this.orderCardTimer);
    this.orderCardTimer = setTimeout(() => {
      this.ui.orderCardPopup.classList.remove('animate-in');
      setTimeout(() => {
        this.ui.orderCardPopup.classList.add('hidden');
        document.body.classList.remove('order-popup-open');
      }, 400);
    }, 4800);
  }

  handleGameStateChange(state, data) {
    if (state === 'SUMMARY') {
      const res = data.result;
      this.grantChallengeReward(this.shift.recordOrder(res.stars, this.gameMode.totalEarnings));
      const orderXp = XP.order(res.stars) + (this.gameMode.orderType?.id !== 'normal' ? XP.specialOrder : 0);
      this.shiftXp = (this.shiftXp || 0) + orderXp;
      this.career.addXp(orderXp);
      this.saveCareer();
      if (this.countySystem?.currentCounty?.id === 'TAINAN' && (res.liquidLeft >= 90 || res.eggsIntact >= 9)) {
        this.achievementManager?.addProgress('TAINAN_SUGAR', 1);
      }
      if (res.cargoType === 'beef_noodles' && (res.soupVolume ?? 0) >= 85) {
        this.achievementManager?.addProgress('NOODLE_CHEF_HERO', 1);
      }
      if (res.cargoType === 'sweet_potato_balls' && (res.ballsIntact ?? 0) === 12) {
        this.achievementManager?.addProgress('POTATO_BALL_MASTER', 1);
      }

      const courierRankEl = document.getElementById('summary-courier-rank');
      if (courierRankEl) courierRankEl.innerText = data.courierRank || '🛵 菜鳥外送猴';
      const streakEl = document.getElementById('summary-streak');
      if (streakEl) streakEl.innerText = data.streak || 1;
      const cargoTitleEl = document.getElementById('summary-cargo-title');
      if (cargoTitleEl) cargoTitleEl.innerText = data.cargo ? `${data.cargo.icon} ${data.cargo.name}` : '🧋 黑糖珍珠鮮奶';

      const stat1LabelEl = document.getElementById('summary-stat1-label');
      const stat2LabelEl = document.getElementById('summary-stat2-label');
      if (stat1LabelEl) stat1LabelEl.innerText = this.boba.getStat1Label() + '：';
      if (stat2LabelEl) stat2LabelEl.innerText = this.boba.getStat2Label() + '：';

      this.ui.summaryRank.innerText = res.rank;
      this.ui.summaryStars.innerText = '★'.repeat(res.stars) + '☆'.repeat(5 - res.stars);
      this.ui.summaryLiquid.innerText = this.boba.getStat1Value();
      this.ui.summarySeal.innerText = this.boba.getStat2Value();
      this.ui.summaryPay.innerText = `$ ${data.orderTotal}`;
      const payout = data.payout;
      if (payout) {
        document.getElementById('summary-payout').textContent =
          `品質小費 $${payout.baseTip} ＋ 時效 $${payout.speedBonus} ＋ 連單 $${payout.streakBonus} ＋ 挑戰 $${payout.challengeBonus} ＋ 炸街賞金 $${payout.stuntBonus}（最高 ${data.bestChain} 連段）`
          + (payout.typeBonus ? ` ＋ ${data.orderTypeLabel}加成 $${payout.typeBonus}` : '');
      }
      if (this.ui.summaryNote) {
        this.ui.summaryNote.innerText = data.note ? `「${data.note}」` : '無特殊備註';
      }
      this.ui.summaryComment.innerText = `「${res.comment}」`;
      this.ui.summaryModal.classList.remove('hidden');
    } else if (state === 'GAME_OVER') {
      if (this.ui.goReason) this.ui.goReason.innerText = data?.reason || '外送失敗！';
      const failTarget = this.gameMode.currentTarget?.pos;
      const failPos = this.taiwanSandbox?.playerMode === 'on_foot' ? this.taiwanSandbox.footPos : this.controller.position;
      const failDist = failTarget ? Math.round(Math.hypot(failTarget.x - failPos.x, failTarget.z - failPos.z)) : 0;
      document.getElementById('go-distance').innerText = `${failDist} m`;
      document.getElementById('gameover-tip').innerText = `💡 ${failTip(data?.reason, failDist)}`;
      if (this.ui.goEarnings) this.ui.goEarnings.innerText = `$ ${data?.earnings ?? 0}`;
      this.shift.recordFail();
      this.ui.btnRetry.innerHTML = (this.shift.active ? '📦 接下一單（班表繼續）' : '🔄 重新挑戰！') + '<span class="key-hint">Enter</span>';
      if (this.ui.gameoverModal) this.ui.gameoverModal.classList.remove('hidden');
      this.sound?.updateEngine(0, false);
    }
  }

  showAchievementToast(ach) {
    if (!this.ui.achievementToast) return;
    if (this.ui.achTitle) this.ui.achTitle.innerText = ach.title;
    if (this.ui.achDesc) this.ui.achDesc.innerText = ach.desc;
    if (this.ui.achPts) this.ui.achPts.innerText = `+${ach.points} PTS`;
    if (this.ui.achIcon) this.ui.achIcon.innerText = ach.icon || '🏆';

    // The toast already names the achievement: bank the points without a second badge.
    this.suppressComboBadge = true;
    this.gameMode?.addCombo(ach.title, ach.points);
    this.suppressComboBadge = false;
    this.notices.push({
      show: () => this.ui.achievementToast.classList.remove('hidden'),
      hide: () => this.ui.achievementToast.classList.add('hidden'),
      seconds: 3.5
    });
  }

  // The city is shared by every county; rename its places to the picked one.
  applyCountyNames(county) {
    if (!this.cityData || this.cityData.real) return; // real streets keep their real names
    const places = applyCountyPlaces(county.id, {
      landmarks: this.cityData.landmarks,
      destinations: this.cityData.destinations,
      outerDistricts: OUTER_DISTRICTS,
      ringCheckpoints: RING_CHECKPOINTS
    });
    if (this.ringRace) { this.ringRace.region = places.region; this.ringRace.lastText = null; }
    // Courier titles, time-of-day names and food spots in the county's own names.
    applyCountyFlavor(county.id);
    if (this.ui?.btnWeather && this.timeWeather?.currentMode) this.ui.btnWeather.innerText = `${this.timeWeather.currentMode.name} (T)`;
    if (this.districtDiscovery) this.districtDiscovery.region = places.region;
    if (this.streetLife) this.streetLife.currentDistrict = null;
    if (this.factory) relabelLandmarkSigns(this.factory, this.cityData.landmarks);
    this.landmark?.setCounty(county.id);
    this.station?.setCity(places.city);
    const story = storyPlaces(county.id);
    this.taiwanSandbox?.setStoryPlaces(story);
    if (this.story) this.story.places = story;
    this.traffic?.trafficSignals?.forEach(sig => sig.mesh.userData.setNames?.(story.roads.main, story.roads[sig.roadKey]));
  }

  updateCamera(dt) {
    const motion = cameraProfile(this.cameraMotion);
    const isOnFoot = this.taiwanSandbox?.playerMode === 'on_foot';
    const playerPos = isOnFoot ? this.taiwanSandbox.footPos : this.controller.position;
    const speedKmH = isOnFoot ? 0 : Math.abs(this.controller.getSpeedKmH());

    // Camera follow heading with speed-adaptive lag
    const turnLag = isOnFoot ? 8.2 : THREE.MathUtils.lerp(9.5, 7.0, Math.min(speedKmH / 90, 1));
    const angleDelta = Math.atan2(Math.sin(this.controller.heading - this.cameraHeading), Math.cos(this.controller.heading - this.cameraHeading));
    this.cameraHeading += angleDelta * (1 - Math.exp(-turnLag * dt));
    const forward = new THREE.Vector3(Math.sin(this.cameraHeading), 0, Math.cos(this.cameraHeading));
    const lateralRight = new THREE.Vector3(forward.z, 0, -forward.x);

    // 1. Longitudinal G-Force Camera Weight Transfer & On-Foot Framing (拉遠/推近慣性)
    const longAccel = isOnFoot ? 0 : (this.controller.longAccel || 0) * motion.weight;
    let targetDist = isOnFoot ? 4.4 : 5.6;
    let targetHeight = isOnFoot ? 2.35 : 2.9;

    if (!isOnFoot) {
      if (longAccel > 0) {
        // Accel thrust: camera pulls back and lowers slightly toward tarmac
        targetDist = 5.6 + Math.min(1.35, longAccel * 0.075);
        targetHeight = 2.9 - Math.min(0.32, longAccel * 0.018);
      } else if (longAccel < 0) {
        // Hard brake dive: camera surges forward toward handlebars, height rises
        targetDist = 5.6 - Math.min(1.05, -longAccel * 0.065);
        targetHeight = 2.9 + Math.min(0.42, -longAccel * 0.022);
      }
      if (this.controller.isPowerSliding) {
        targetDist -= 0.35;
        targetHeight -= 0.14;
      }
    }
    this.cameraDistance = THREE.MathUtils.damp(this.cameraDistance, targetDist, 6.0, dt);
    this.cameraHeight = THREE.MathUtils.damp(this.cameraHeight, targetHeight, 6.0, dt);

    // 2. Cornering Apex Look-Ahead + Power-Slide Lateral Framing (過彎前瞻與甩尾橫移視角)
    const slideOffset = (!isOnFoot && this.controller.driftSlipAngle) ? (this.controller.driftSlipAngle * 1.85 * motion.weight) : 0;
    const targetApex = isOnFoot ? 0 : (-this.controller.rollAngle * 2.1 * motion.weight + slideOffset);
    this.cameraApexOffset = THREE.MathUtils.damp(this.cameraApexOffset, targetApex, 5.5, dt);

    // 3. Speed-Scaled Road Micro-Shake & Rumble Strip / Bump Feedback
    this.cameraShakeTimer += dt;
    const speedShake = speedKmH > 30 ? Math.min(0.018, ((speedKmH - 30) / 80) * 0.018) : 0;
    let rumbleShake = 0;
    if (!isOnFoot) {
      if (this.controller.onRumbleStrip) {
        rumbleShake = 0.036;
      } else if (this.controller.isOnGutter) {
        rumbleShake = 0.022;
      } else if (this.controller.isPowerSliding && this.controller.driftCharge === 1) {
        rumbleShake = 0.016;
      }
    }

    if (this.controller.cameraShakeImpulse > 0.001) {
      this.cameraJolt = Math.max(this.cameraJolt, this.controller.cameraShakeImpulse);
      this.controller.cameraShakeImpulse = THREE.MathUtils.damp(this.controller.cameraShakeImpulse, 0, 11.0, dt);
    }
    this.cameraJolt = THREE.MathUtils.damp(this.cameraJolt, 0, 9.5, dt);

    const totalJitter = (speedShake + rumbleShake + this.cameraJolt * 0.55) * motion.shake;
    const shakeX = Math.sin(this.cameraShakeTimer * 65.0) * totalJitter;
    const shakeY = Math.cos(this.cameraShakeTimer * 82.0) * totalJitter * 0.85 + (this.cameraJolt * 0.35 * motion.shake);

    let targetCamPos;
    let targetLookAt;

    if (this.cameraMode === 'chase' || isOnFoot) {
      // Dynamic chase camera following behind with lean tilt, jump tracking, and suspension height damping
      const suspYOffset = isOnFoot
        ? (this.taiwanSandbox?.footY || 0) * 0.55
        : (this.controller.suspensionY || 0) * 0.45 * motion.suspension;
      const slideCamSwing = (!isOnFoot && this.controller.driftSlipAngle) ? (-this.controller.driftSlipAngle * 0.85 * motion.weight) : 0;
      targetCamPos = playerPos.clone()
        .sub(forward.clone().multiplyScalar(this.cameraDistance))
        .add(new THREE.Vector3(0, this.cameraHeight + suspYOffset, 0))
        .add(lateralRight.clone().multiplyScalar(shakeX + slideCamSwing))
        .add(new THREE.Vector3(0, shakeY, 0));

      targetLookAt = playerPos.clone()
        .add(forward.clone().multiplyScalar(isOnFoot ? 2.4 : 3.4))
        .add(new THREE.Vector3(0, (isOnFoot ? 1.35 : 1.15) + suspYOffset * 0.35, 0))
        .add(lateralRight.clone().multiplyScalar(this.cameraApexOffset));
    } else {
      // First-person handlebar / visor camera with head-bob and suspension response
      const headSuspY = (this.controller.suspensionY || 0) * 0.75 * motion.suspension;
      targetCamPos = playerPos.clone()
        .add(new THREE.Vector3(0, 1.28 + headSuspY, 0))
        .add(forward.clone().multiplyScalar(0.42))
        .add(lateralRight.clone().multiplyScalar(shakeX * 0.7))
        .add(new THREE.Vector3(0, shakeY * 0.7, 0));

      targetLookAt = targetCamPos.clone()
        .add(forward.clone().multiplyScalar(10.0))
        .add(lateralRight.clone().multiplyScalar(this.cameraApexOffset * 0.6));
    }

    const followSmoothing = 1 - Math.exp(-11 * dt);
    this.camera.position.lerp(targetCamPos, followSmoothing);
    this.camera.lookAt(targetLookAt);

    // 4. Dynamic Speed, Nitro, Apex Boost & Slipstream Lens FOV Warp
    const speedFov = (speedKmH / 100.0) * 11.0;
    const chainFov = this.gameMode.chainCount >= 2 ? (this.gameMode.comboMultiplier - 1) * 2 : 0;
    const boostFov = (!isOnFoot && this.controller.apexBoostTimer > 0 ? 7.5 : 0)
      + (!isOnFoot && this.controller.slipstreamTimer > 0 ? 5.5 : 0);
    const onFootSprintFov = (isOnFoot && this.controller.keys?.shift) ? 4.0 : 0;
    const targetFov = 60 + motion.fov * (speedFov + chainFov + boostFov + onFootSprintFov + (!isOnFoot && this.controller.isNitro ? 12 : 0) + (!isOnFoot && this.controller.isOnGutter ? 4 : 0));
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6.5, dt);
    this.camera.updateProjectionMatrix();

    // 5. Camera bank roll with scooter lean for centrifugal sensation
    if (!isOnFoot) {
      this.camera.rotateZ(-this.controller.rollAngle * 0.075 * motion.bank);
    }

    // 6. Dynamic Speedlines Vignette Overlay (極速動態速度線光暈)
    if (this.ui.speedlinesOverlay) {
      const chainLines = this.gameMode.chainCount >= 2 ? (this.gameMode.comboMultiplier - 1) * 0.12 : 0;
      const boostLines = (!isOnFoot && (this.controller.apexBoostTimer > 0 || this.controller.slipstreamTimer > 0)) ? 0.32 : 0;
      const speedLinesAlpha = isOnFoot ? 0 : Math.min(0.92, chainLines + boostLines + ((speedKmH > 58 || this.controller.isNitro)
        ? Math.max(0, (speedKmH - 58) / 36) + (this.controller.isNitro ? 0.35 : 0)
        : 0));
      this.ui.speedlinesOverlay.style.opacity = (speedLinesAlpha * motion.lines).toFixed(2);
    }
  }

  updateHUD() {
    const guidanceEl = document.getElementById('delivery-guidance');
    const guidance = this.deliveryGuidance();
    this.sound?.updateHeadsUp?.(guidance);
    if (guidanceEl.textContent !== guidance) {
      guidanceEl.textContent = guidance;
      guidanceEl.classList.toggle('guidance-alert', /^(🔴|🚸|👮|📸)/u.test(guidance));
    }
    const deliveryProgress = document.getElementById('delivery-progress');
    deliveryProgress.value = this.gameMode.arrivalProgress;
    deliveryProgress.hidden = this.gameMode.state !== 'DELIVERING' || this.gameMode.arrivalProgress <= 0;
    // 1. Mission Target & Distance
    if (this.gameMode.currentTarget) {
      this.ui.targetName.innerText = this.gameMode.currentTarget.name;
      const dist = this.gameMode.getDistanceToTarget(this.controller.position);
      this.ui.targetDist.innerText = `${dist}m`;
      document.getElementById('order-challenge').textContent = this.gameMode.getChallengeLabel();
    }
    const exploring = this.gameMode.state === 'EXPLORING';
    if (exploring) {
      this.ui.targetName.innerText = '自由練車 · 不限時街區探索';
      this.ui.targetDist.innerText = '—';
      document.getElementById('order-challenge').textContent = '貨物保護中 · 練習轉彎與煞車 · 不計收益';
    }

    // 2. Timer
    const t = Math.ceil(this.gameMode.timeRemaining);
    this.ui.timerDisplay.innerText = exploring ? '∞' : t;
    if (t <= 15) {
      this.ui.timerCard.classList.add('danger');
    } else {
      this.ui.timerCard.classList.remove('danger');
    }

    // 3. Earnings & Score
    this.ui.earningsDisplay.innerText = this.gameMode.totalEarnings;
    this.ui.scoreDisplay.innerText = this.gameMode.score;

    // 4. Speedometer
    const speed = this.controller.getSpeedKmH();
    this.ui.speedDisplay.innerText = speed;
    const meter = this.ui.driftMeter;
    const charge = this.controller.driftCharge;
    const boost = this.controller.apexRemaining;
    const showDrift = this.taiwanSandbox?.playerMode !== 'on_foot' && (charge > 0 || boost > 0);
    meter.hidden = !showDrift;
    if (showDrift) {
      const phase = charge === 1 ? 'ready' : charge > 0 ? 'charging' : 'boost';
      if (meter.dataset.phase !== phase) {
        meter.dataset.phase = phase;
        meter.firstElementChild.textContent = phase === 'ready' ? '放煞車！' : phase === 'charging' ? '甩尾蓄力' : '出彎加速';
      }
      meter.style.setProperty('--fill', Math.floor((charge || boost) * 100) + '%');
    }

    // 5. Gutter, Wheelie & Nitro Badges
    if (this.controller.isOnGutter) {
      this.ui.gutterBadge.classList.add('active');
    } else {
      this.ui.gutterBadge.classList.remove('active');
    }

    if (this.controller.isWheelie) {
      this.ui.wheelieBadge.classList.add('active');
    } else {
      this.ui.wheelieBadge.classList.remove('active');
    }

    if (this.controller.isNitro) {
      this.ui.nitroBadge?.classList.add('active');
    } else {
      this.ui.nitroBadge?.classList.remove('active');
    }

    if (this.shop) {
      const vName = this.shop.getVehicleName();
      const exhStr = this.shop.equipped.exhaust === 'white_iron'
        ? '改裝回壓白鐵管 ⚡'
        : '原廠黑鐵管';
      this.ui.speedoSub.innerText = `${vName} ｜ ${exhStr}`;
    }

    // 6. Adaptive Multi-Cargo Gauges
    const cargoTitleEl = document.getElementById('cargo-title');
    const cargoStat1El = document.getElementById('cargo-stat1-label');
    const cargoStat2El = document.getElementById('cargo-stat2-label');

    if (cargoTitleEl) cargoTitleEl.innerText = this.boba.getTitle();
    if (cargoStat1El) cargoStat1El.innerText = this.boba.getStat1Label();
    if (cargoStat2El) cargoStat2El.innerText = this.boba.getStat2Label();

    this.ui.liquidPct.innerText = this.boba.getStat1Value();
    this.ui.liquidBar.style.width = `${this.boba.getStat1Pct()}%`;

    this.ui.sealPct.innerText = this.boba.getStat2Value();
    this.ui.sealBar.style.width = `${this.boba.getStat2Pct()}%`;

    this.ui.bobaAlert.innerText = this.boba.statusMessage;
    if (this.boba.statusMessage.includes('⚠️') || this.boba.statusMessage.includes('⚡')) {
      this.ui.bobaAlert.classList.add('danger');
    } else {
      this.ui.bobaAlert.classList.remove('danger');
    }

    // 7. Dynamic Taiwanese Blue Road Sign (如台北GTA道路路牌)
    const road = this.getCurrentRoadName(this.controller.position.x, this.controller.position.z);
    const roadNameEl = document.getElementById('road-sign-name');
    const roadSubEl = document.getElementById('road-sign-sub');
    if (roadNameEl && roadNameEl.innerText !== road.name) {
      roadNameEl.innerText = road.name;
      if (roadSubEl) roadSubEl.innerText = road.sub;
      this.flashHudPanel(document.getElementById('road-sign-badge'), 3500);
    }
    const streetKey = `${document.getElementById('district-name')?.textContent}|${document.getElementById('street-progress')?.textContent}`;
    if (streetKey !== this.lastStreetKey) {
      this.lastStreetKey = streetKey;
      this.flashHudPanel(document.querySelector('.street-card'), 4500);
    }
  }

  getCurrentRoadName(x, z) {
    if (this.cityData?.real) return { name: this.cityData.roadNameAt(x, z), sub: '' };
    const road = this.getTaipeiRoadName(x, z);
    const local = countyRoads(this.countySystem?.currentCounty?.id);
    if (!local || !road.key) return road;
    const name = road.key.split('/').map(k => k.endsWith('Jct') ? `${local[k.slice(0, -3)]}路口` : local[k]).join(' / ');
    return { name, sub: local.en };
  }

  getTaipeiRoadName(x, z) {
    // 1. Check near North Gate Roundabout (Z = -230)
    if (Math.abs(z - (-230)) < 26) {
      if (Math.hypot(x, z - (-230)) < 18) {
        return { key: 'northGate', name: '北門圓環', sub: 'Beimen Roundabout' };
      }
      return { key: 'northBlvd', name: '北門圓環大道', sub: 'North Ring Blvd.' };
    }

    // 2. East-West cross intersections / boulevards
    const isCrossZ = (cz) => Math.abs(z - cz) < 10;
    
    if (isCrossZ(-115)) {
      if (x <= -100) return { key: 'crossN/westRingJct', name: '南京西路 / 環河路口', sub: 'Nanjing & Huanhe Jct.' };
      if (x >= 100) return { key: 'crossN/eastRingJct', name: '南京西路 / 東環路口', sub: 'Nanjing & East Ring Jct.' };
      return { key: 'crossN', name: '南京西路', sub: 'Nanjing W. Rd.' };
    }
    if (isCrossZ(0)) {
      if (x <= -100) return { key: 'crossC/westRingJct', name: '中正大道 / 環河路口', sub: 'Zhongzheng & Huanhe Jct.' };
      if (x >= 100) return { key: 'crossC/eastRingJct', name: '中正大道 / 東環路口', sub: 'Zhongzheng & East Ring Jct.' };
      return { key: 'crossC', name: '中正大道', sub: 'Zhongzheng Blvd.' };
    }
    if (isCrossZ(115)) {
      if (x <= -100) return { key: 'crossS/westRingJct', name: '和平西路 / 環河路口', sub: 'Heping & Huanhe Jct.' };
      if (x >= 100) return { key: 'crossS/eastRingJct', name: '和平西路 / 東環路口', sub: 'Heping & East Ring Jct.' };
      return { key: 'crossS', name: '和平西路', sub: 'Heping W. Rd.' };
    }
    if (Math.abs(z - 230) < 18) {
      return { key: 'southBlvd', name: '南環水岸大道', sub: 'South Ring Blvd.' };
    }

    // 3. North-South avenues / alleys
    if (x <= -100) {
      return { key: 'riverside', name: '淡水河堤觀景道', sub: 'Tamsui Riverside Promenade' };
    }
    if (x <= -48) {
      return { key: 'oldStreet', name: '延平北路老街', sub: 'Yanping N. Rd.' };
    }
    if (x <= -16) {
      return { name: '文青老街防火巷', sub: 'Historic Culture Alley' };
    }
    if (x >= 100) {
      return { key: 'market', name: '東環夜市大道', sub: 'East Ring Night Market Blvd.' };
    }
    if (x >= 48) {
      return { key: 'finance', name: '重慶南路金融街', sub: 'Chongqing S. Rd.' };
    }
    if (x >= 16) {
      return { name: '夜市美食宵夜巷', sub: 'Food Market Alley' };
    }
    return { key: 'main', name: '忠孝大道', sub: 'Zhongxiao Blvd.' };
  }

  showFineToast(msg, kind = 'fine') {
    const look = toastLook(kind);
    this.notices.push({
      show: () => {
        const toast = this.ui.fineToast;
        this.ui.fineMsg.innerText = msg;
        const icon = toast.querySelector('.fine-icon');
        if (icon) icon.textContent = look.icon;
        toast.classList.remove('toast-reward', 'toast-warn', 'toast-info');
        if (look.cls) toast.classList.add(look.cls);
        toast.classList.remove('hidden');
      },
      hide: () => this.ui.fineToast.classList.add('hidden'),
      seconds: 2.5
    });
  }

  triggerScreenFlash() {
    this.ui.screenFlash.classList.add('flashing');
    const t = setTimeout(() => {
      this.ui.screenFlash.classList.remove('flashing');
    }, 120);
    t?.unref?.();
  }

  showPolaroidPhotoCard(data) {
    const card = document.getElementById('polaroid-card');
    if (!card) return;
    const badge = card.querySelector('.polaroid-badge');
    const title = card.querySelector('.polaroid-title');
    const stats = card.querySelector('.polaroid-stats');
    const bounty = card.querySelector('.polaroid-bounty');

    if (badge) {
      badge.textContent = `${data.rating} 級特技`;
      badge.className = `polaroid-badge rating-${data.rating.toLowerCase()}`;
    }
    if (title) title.textContent = data.stuntType;
    if (stats) stats.textContent = `壓車傾角: ${data.leanDeg}° ｜ 時速: ${data.speedKmH} km/h`;
    if (bounty) bounty.textContent = `💰 追焦特技獎金 +$${data.bounty}`;

    card.classList.remove('hidden');
    card.classList.remove('polaroid-animate');
    void card.offsetWidth;
    card.classList.add('polaroid-animate');

    if (this.polaroidTimer) clearTimeout(this.polaroidTimer);
    this.polaroidTimer = setTimeout(() => {
      card.classList.add('hidden');
      card.classList.remove('polaroid-animate');
    }, 3400);
    this.polaroidTimer?.unref?.();
  }

  openShop() {
    this.controller.keys = {};
    this.sound.updateEngine(0, false);
    this.ui.shopCash.innerText = this.gameMode.totalEarnings;
    this.renderShopCategory('vehicle', 'cards-vehicle');
    this.renderShopCategory('box', 'cards-box');
    this.renderShopCategory('seal', 'cards-seal');
    this.renderShopCategory('exhaust', 'cards-exhaust');
    this.renderShopCategory('horn', 'cards-horn');
    this.renderShopCategory('mudguard', 'cards-mudguard');
    this.renderShopCategory('outfit', 'cards-outfit');
    this.renderShopCategory('underglow', 'cards-underglow');
    this.ui.shopModal.classList.remove('hidden');
  }

  renderShopCategory(catKey, containerId) {
    const container = document.getElementById(containerId);
    if (!container || !this.shop) return;
    container.innerHTML = '';

    const items = this.shop.items[catKey];
    items.forEach(item => {
      const card = document.createElement('div');
      const isEquipped = this.shop.equipped[catKey] === item.id;
      const locked = !this.career.isUnlocked(catKey, item.id);
      card.className = `shop-card ${isEquipped ? 'equipped' : ''} ${locked ? 'locked' : ''}`;

      card.innerHTML = `
        <div>
          <div class="shop-card-header">
            <span>${item.icon}</span>
            <span>${item.name}</span>
          </div>
          <div class="shop-card-desc">${item.desc}</div>
        </div>
        <div class="shop-card-footer">
          <span class="cost-tag">${locked ? `🔒 Lv.${unlockLevel(catKey, item.id)} 解鎖` : item.owned ? '已擁有' : `$ ${item.cost}`}</span>
          <span class="status-tag ${isEquipped ? 'equipped' : ''}">${locked ? '升級後可用' : isEquipped ? '使用中' : (item.owned ? '點擊裝備' : '點擊購買')}</span>
        </div>
      `;

      card.addEventListener('click', () => {
        if (locked) return this.showLockedHint(catKey, item.id);
        const res = this.shop.buyOrEquip(catKey, item.id, this.gameMode.totalEarnings);
        if (res.success) {
          if (res.costDeducted > 0) {
            this.gameMode.totalEarnings -= res.costDeducted;
          }
          this.saveCareer();
          this.controller.updateVisualUpgrades(this.shop.equipped, this.factory);
          if (catKey === 'outfit') {
            this.taiwanSandbox?.updateRiderOutfit(item.id);
            document.querySelectorAll('.outfit-card').forEach(oc => {
              const matches = oc.getAttribute('data-outfit') === item.id;
              oc.classList.toggle('active', matches);
              oc.setAttribute('aria-checked', String(matches));
            });
          }
          this.openShop();
          this.updateHUD();
        } else {
          alert(res.reason);
        }
      });

      container.appendChild(card);
    });
  }

  renderRadar() {
    if (!this.radarCanvas) return;
    const ctx = this.radarCanvas.getContext('2d');
    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 0.85; // radar zoom scale

    ctx.clearRect(0, 0, w, h);

    // Radar Concentric rings
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.25)';
    ctx.lineWidth = 1;
    [20, 40, 55].forEach(r => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Radar crosshairs
    ctx.beginPath();
    ctx.moveTo(cx, cy - 55); ctx.lineTo(cx, cy + 55);
    ctx.moveTo(cx - 55, cy); ctx.lineTo(cx + 55, cy);
    ctx.stroke();

    const pPos = this.controller.position;
    let heading = this.controller.heading;
    // New Taipei Zhongyonghe Bermuda Triangle Radar Glitch
    if (this.countySystem?.currentCounty?.radarGlitch) {
      if (Math.sin(Date.now() * 0.003) > 0.3) {
        heading += Math.sin(Date.now() * 0.02) * 0.6;
      }
    }
    const cosH = Math.cos(-heading);
    const sinH = Math.sin(-heading);

    const worldToRadar = (wx, wz) => {
      // Mirrored in x: the chase camera shows world +X on the LEFT when facing +Z, and the
      // radar must match the street ahead (same as the north-up world map, +Z down).
      const dx = pPos.x - wx;
      const dz = wz - pPos.z;
      // Rotate by player heading so radar is always heading-up
      const rx = (dx * cosH - dz * sinH) * scale;
      const ry = -(dx * sinH + dz * cosH) * scale;
      return { x: cx + rx, y: cy + ry };
    };

    // 0. Draw Street Grid Network on Radar (路網地圖底層)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 55, 0, Math.PI * 2);
    ctx.clip();

    const drawRadarRoad = (x1, z1, x2, z2, color, width) => {
      const p1 = worldToRadar(x1, z1);
      const p2 = worldToRadar(x2, z2);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    };

    // Building footprints within radar range (~65 m), drawn under the roads.
    ctx.fillStyle = 'rgba(150, 175, 170, 0.28)';
    for (const b of this.cityData.footprints || []) {
      if (Math.abs(b.x - pPos.x) > 70 || Math.abs(b.z - pPos.z) > 70) continue;
      const corners = [[b.minX, b.minZ], [b.maxX, b.minZ], [b.maxX, b.maxZ], [b.minX, b.maxZ]].map(([x, z]) => worldToRadar(x, z));
      ctx.beginPath();
      corners.forEach((c, i) => (i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y)));
      ctx.fill();
    }

    // Main Avenue (南北向幹道)
    for (const r of this.cityData.roads) {
      // Real-street maps have hundreds of short pieces: skip the ones out of range.
      if (Math.min(r.x1, r.x2) - pPos.x > 90 || pPos.x - Math.max(r.x1, r.x2) > 90 || Math.min(r.z1, r.z2) - pPos.z > 90 || pPos.z - Math.max(r.z1, r.z2) > 90) continue;
      drawRadarRoad(r.x1, r.z1, r.x2, r.z2, 'rgba(180, 220, 210, 0.25)', r.width);
    }

    // Street route to the target, so the radar shows which way to turn.
    const route = this.gameMode.state === 'DELIVERING' ? this.routeGuide?.path : null;
    if (route) {
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const here = worldToRadar(pPos.x, pPos.z);
      ctx.moveTo(here.x, here.y);
      const s0 = this.routeGuide.s;
      let acc = 0;
      for (let i = 1; i < route.length; i++) {
        acc += Math.hypot(route[i].x - route[i - 1].x, route[i].z - route[i - 1].z);
        if (acc <= s0) continue;
        const p = worldToRadar(route[i].x, route[i].z);
        ctx.lineTo(p.x, p.y);
        if (Math.hypot(route[i].x - pPos.x, route[i].z - pPos.z) > 90) break;
      }
      ctx.stroke();
    }

    ctx.restore();

    // 1. Draw Destination Beacon (Pulsing Green dot or Edge Chevron Pointer)
    if (this.gameMode.currentTarget) {
      const bPos = worldToRadar(this.gameMode.currentTarget.pos.x, this.gameMode.currentTarget.pos.z);
      const dist = Math.hypot(bPos.x - cx, bPos.y - cy);
      if (dist <= 52) {
        const pulse = (Math.sin(Date.now() * 0.008) + 1) * 2;
        ctx.fillStyle = '#00e676';
        ctx.beginPath();
        ctx.arc(bPos.x, bPos.y, 4 + pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bPos.x, bPos.y, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const ang = Math.atan2(bPos.y - cy, bPos.x - cx);
        const rx = cx + Math.cos(ang) * 51;
        const ry = cy + Math.sin(ang) * 51;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(ang);
        ctx.fillStyle = '#00e676';
        ctx.beginPath();
        ctx.moveTo(5, 0); ctx.lineTo(-4, -4); ctx.lineTo(-2, 0); ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 2. Draw Alphard hazard vans (Red squares)
    ctx.fillStyle = '#ff1744';
    this.traffic.alphards.forEach(car => {
      const r = worldToRadar(car.pos.x, car.pos.z);
      if (Math.hypot(r.x - cx, r.y - cy) < 55) {
        ctx.fillRect(r.x - 2, r.y - 2, 4, 4);
      }
    });

    // 3. Draw Grandmas (Magenta circles)
    ctx.fillStyle = '#e040fb';
    this.traffic.grandmas.forEach(g => {
      const r = worldToRadar(g.mesh.position.x, g.mesh.position.z);
      if (Math.hypot(r.x - cx, r.y - cy) < 55) {
        ctx.beginPath();
        ctx.arc(r.x, r.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // 4. Draw Speed Cameras (Yellow diamonds)
    ctx.fillStyle = '#ffd600';
    this.traffic.speedCameras.forEach(cam => {
      const r = worldToRadar(cam.pos.x, cam.pos.z);
      if (Math.hypot(r.x - cx, r.y - cy) < 55) {
        ctx.beginPath();
        ctx.moveTo(r.x, r.y - 3);
        ctx.lineTo(r.x + 3, r.y);
        ctx.lineTo(r.x, r.y + 3);
        ctx.lineTo(r.x - 3, r.y);
        ctx.closePath();
        ctx.fill();
      }
    });

    // 4.5 Draw Remote Multiplayer Racers (Purple circles)
    if (this.network && this.network.remotePlayers.size > 0) {
      ctx.fillStyle = '#c084fc';
      this.network.remotePlayers.forEach(rp => {
        const r = worldToRadar(rp.currentPos.x, rp.currentPos.z);
        if (Math.hypot(r.x - cx, r.y - cy) < 55) {
          ctx.beginPath();
          ctx.arc(r.x, r.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }

    // 4.55 Someone at the kerb needs a hand (amber dot). Once the rider has taken it on (a hen to
    // catch, a bag to deliver) an amber arrow at the rim keeps pointing there.
    const rsAt = this.roadside?.target;
    if (rsAt) {
      const r = worldToRadar(rsAt.x, rsAt.z);
      ctx.fillStyle = '#ffd54f';
      if (Math.hypot(r.x - cx, r.y - cy) < 52) {
        ctx.beginPath();
        ctx.arc(r.x, r.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.roadside.holding) {
        const ang = Math.atan2(r.y - cy, r.x - cx);
        ctx.save();
        ctx.translate(cx + Math.cos(ang) * 51, cy + Math.sin(ang) * 51);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(5, 0); ctx.lineTo(-4, -4); ctx.lineTo(-2, 0); ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 4.6 Draw Uncle Ming's Tire Pressure Pitstop (Green pump marker)
    if (this.cityData?.airCompressor) {
      const airR = worldToRadar(this.cityData.airCompressor.x, this.cityData.airCompressor.z);
      if (Math.hypot(airR.x - cx, airR.y - cy) < 55) {
        ctx.fillStyle = '#00e676';
        ctx.beginPath();
        ctx.arc(airR.x, airR.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4.7 Draw Sobriety Checkpoint (Blue & Red flashing marker)
    if (this.cityData?.sobrietyCheckpoint) {
      const sobR = worldToRadar(this.cityData.sobrietyCheckpoint.x, this.cityData.sobrietyCheckpoint.z);
      if (Math.hypot(sobR.x - cx, sobR.y - cy) < 55) {
        ctx.fillStyle = (Math.floor(Date.now() / 250) % 2 === 0) ? '#ff1744' : '#00e5ff';
        ctx.beginPath();
        ctx.arc(sobR.x, sobR.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4.8 GTA Taipei Quest Beacons (阿明、小美、阿強)
    if (this.taiwanSandbox?.quests) {
      this.taiwanSandbox.quests.forEach(q => {
        if (q.completed || this.taiwanSandbox.questLocked?.(q)) return;
        const qr = worldToRadar(q.pos.x, q.pos.z);
        const dist = Math.hypot(qr.x - cx, qr.y - cy);
        let rx = qr.x, ry = qr.y;
        if (dist > 52) {
          const ang = Math.atan2(qr.y - cy, qr.x - cx);
          rx = cx + Math.cos(ang) * 51;
          ry = cy + Math.sin(ang) * 51;
        }
        ctx.fillStyle = `#${q.color.toString(16).padStart(6, '0')}`;
        ctx.beginPath();
        ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(q.symbol, rx, ry);

        // Pulse the current main-story target.
        if (this.story?.activeObjective?.questId === q.id) {
          const pulse = (performance.now() % 1200) / 1200;
          ctx.strokeStyle = `rgba(255, 122, 168, ${1 - pulse})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(rx, ry, 6 + pulse * 8, 0, Math.PI * 2);
          ctx.stroke();
        }
      });
    }

    // 4.85 Walk-In Street Stores (7-11, 永和豆漿, 雙子星檳榔攤)
    if (this.taiwanSandbox?.stores) {
      this.taiwanSandbox.stores.forEach(s => {
        const sr = worldToRadar(s.pos.x, s.pos.z);
        if (Math.hypot(sr.x - cx, sr.y - cy) < 55) {
          ctx.fillStyle = `#${s.color.toString(16).padStart(6, '0')}`;
          ctx.beginPath();
          ctx.arc(sr.x, sr.y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 7px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(s.symbol, sr.x, sr.y);
        }
      });
    }

    // 4.9 Crazy Taxi Passengers (when driving Taxi)
    if (this.taiwanSandbox?.drivenVehicleType === 'taxi' && this.taiwanSandbox?.taxiPassengers) {
      this.taiwanSandbox.taxiPassengers.forEach(p => {
        if (!p.active) return;
        const pr = worldToRadar(p.pos.x, p.pos.z);
        if (Math.hypot(pr.x - cx, pr.y - cy) < 55) {
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#000000';
          ctx.font = 'bold 7px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('客', pr.x, pr.y);
        }
      });
    }

    // 4.10 Police Pursuit Cruisers (Flashing Red/Blue)
    if (this.traffic?.wantedHeat > 0 && this.traffic?.policeCruisers) {
      const isRed = Math.floor(Date.now() / 180) % 2 === 0;
      ctx.fillStyle = isRed ? '#ef4444' : '#3b82f6';
      this.traffic.policeCruisers.forEach(pc => {
        const pr = worldToRadar(pc.mesh.position.x, pc.mesh.position.z);
        if (Math.hypot(pr.x - cx, pr.y - cy) < 55) {
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      });
    }

    // 4.11 Dynamic GPS Navigation Line to Destination
    let navTarget = null;
    if (this.taiwanSandbox?.prologueActive) {
      if (this.taiwanSandbox.prologueStage === 'find_ming') {
        navTarget = this.taiwanSandbox.quests.find(q => q.id === 'ming_tea')?.pos;
      } else if (this.taiwanSandbox.prologueStage === 'board_scooter') {
        navTarget = this.taiwanSandbox.parkedScooterPos || new THREE.Vector3(0, 0, -138);
      }
    } else if (this.taiwanSandbox?.activeTaxiFare) {
      navTarget = this.taiwanSandbox.activeTaxiFare.destPos;
    } else if (this.taiwanSandbox?.activeQuest) {
      navTarget = this.taiwanSandbox.activeQuest.targetPos;
    } else if (this.gameMode?.currentTarget) {
      navTarget = this.gameMode.currentTarget.pos;
    }

    if (navTarget) {
      const nr = worldToRadar(navTarget.x, navTarget.z);
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = -Date.now() * 0.02;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(nr.x, nr.y);
      ctx.stroke();
      ctx.restore();

      // Pulsing destination pin on radar border if far
      const dist = Math.hypot(nr.x - cx, nr.y - cy);
      let px = nr.x, py = nr.y;
      if (dist > 52) {
        const ang = Math.atan2(nr.y - cy, nr.x - cx);
        px = cx + Math.cos(ang) * 51;
        py = cy + Math.sin(ang) * 51;
      }
      ctx.fillStyle = '#00f0ff';
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // 4.12 Four District Cultural Interactive Landmarks on Radar
    const districtHotspots = [
      { x: 6.5, z: -420, color: '#4dd0e1', sym: '泉' },  // Yangmingshan Hot Spring
      { x: 58.5, z: 348.5, color: '#00e676', sym: '電' }, // 101 Battery Swap
      { x: -216.5, z: -5.5, color: '#ffb74d', sym: '跳' },// Wharf Jump Ramp
      { x: 213, z: 96.5, color: '#ffd54f', sym: '廟' }   // Ciyou Temple Blessing
    ];
    districtHotspots.forEach(hp => {
      const hr = worldToRadar(hp.x, hp.z);
      if (Math.hypot(hr.x - cx, hr.y - cy) < 54) {
        ctx.fillStyle = hp.color;
        ctx.beginPath();
        ctx.arc(hr.x, hr.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#111827';
        ctx.font = 'bold 6.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(hp.sym, hr.x, hr.y);
      }
    });

    // 5. Draw Player at Center (Cyan forward arrow)
    ctx.fillStyle = '#00e5ff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx + 4, cy + 4);
    ctx.lineTo(cx, cy + 2);
    ctx.lineTo(cx - 4, cy + 4);
    ctx.closePath();
    ctx.fill();
  }

  // Pause-menu volume sliders (saved in localStorage by SoundManager).
  buildVolumeControls() {
    const box = document.getElementById('pause-audio');
    if (!box || box.childElementCount) return;
    const vols = this.sound.getVolumes();
    for (const { key, label } of VOLUME_CHANNELS) {
      const row = document.createElement('label');
      const name = document.createElement('span');
      name.textContent = label;
      const input = document.createElement('input');
      input.type = 'range';
      input.min = '0';
      input.max = '100';
      input.step = '5';
      input.value = String(Math.round(vols[key] * 100));
      input.dataset.channel = key;
      const out = document.createElement('output');
      out.textContent = input.value;
      input.addEventListener('input', () => {
        out.textContent = input.value;
        this.sound.setVolume(key, Number(input.value) / 100);
      });
      // Short preview so the level can be judged while the game is paused.
      input.addEventListener('change', () => {
        if (key === 'voice') this.sound.speak('語音音量', { priority: 3 });
        else if (key !== 'music') this.sound.playCoinPickup?.();
      });
      row.append(name, input, out);
      box.append(row);
    }
  }

  // How hard the tea is swinging in the cup (0..1), for the slosh sound.
  sloshAmount() {
    const b = this.boba;
    if (this.gameMode?.state !== 'DELIVERING' || b?.cargoType !== 'boba' || !(b.liquid > 0)) return 0;
    return Math.min(1, Math.abs(b.liquidAngleVel || 0) * 0.6 + Math.abs(b.liquidAngle || 0) * 0.4) * Math.min(1, b.liquid / 40);
  }

  musicIntensity() {
    if (this.traffic?.pursuitActive) return 3;
    const gm = this.gameMode;
    if (gm?.state !== 'DELIVERING') return 0;
    // Trailing the rival courier sounds as urgent as the last seconds of the clock.
    return gm.timeRemaining < 15 || (gm.rival && this.sound?.raceLead === 'rival') ? 2 : 1;
  }

  // Street ambience, passing traffic and menu ducking follow the rider every frame;
  // the nearby-vehicle scan only runs every few frames.
  updateAudioListener(dt, active) {
    if (!this.sound?.initialized) return;
    if (!this.audioZonesSet && this.cityData?.landmarks) {
      this.sound.setZones(this.cityData.landmarks, [
        { id: 'station', x: STATION.x, z: STATION.z, kind: 'station', radius: 60 },
        // Unfound shrines can be heard from a few metres away: a hint for the hunt.
        ...(this.shrineHunt?.shrines || []).filter(s => !this.shrineHunt.found.has(s.id))
          .map(s => ({ id: s.id, x: s.x, z: s.z, kind: 'shrine', radius: 26 }))
      ]);
      this.audioZonesSet = true;
    }
    this.audioScanFrame = ((this.audioScanFrame || 0) + 1) % 4;
    if (this.audioScanFrame === 0) {
      const onFootNow = this.taiwanSandbox?.playerMode === 'on_foot';
      this.audioNearby = active
        ? nearbyVehicles(
          this.traffic,
          onFootNow ? this.taiwanSandbox.footPos : this.controller.position,
          onFootNow ? this.taiwanSandbox.footHeading : this.controller.heading,
          VEHICLE_LISTS, this.outerTraffic)
        : [];
    }
    const onFoot = this.taiwanSandbox?.playerMode === 'on_foot';
    const t = this.traffic;
    this.sound.tick(dt, {
      pos: onFoot ? this.taiwanSandbox.footPos : this.controller.position,
      heading: onFoot ? this.taiwanSandbox.footHeading : this.controller.heading,
      sirenPos: t?.pursuitActive ? t.pursuitPos : null,
      musicIntensity: this.musicIntensity(),
      slosh: this.sloshAmount(),
      timeLeft: this.gameMode?.state === 'DELIVERING' ? this.gameMode.timeRemaining : null,
      active,
      speedKmH: active ? (this.controller.getSpeedKmH?.() ?? 0) : 0,
      onFoot: this.taiwanSandbox?.playerMode === 'on_foot',
      nearby: this.audioNearby || [],
      hour: this.timeWeather?.hour,
      engineId: drivenEngineId(this.taiwanSandbox?.drivenVehicleType),
      signals: this.cityData?.signalStops
        ? signalsForRider(this.cityData.signalStops, this.controller.position, this.controller.heading,
          stop => signalPhase(stop, this.city.signalTime))
        : t?.trafficSignals?.map(sig => ({
          x: sig.mesh?.position?.x ?? 0, z: sig.interZ, state: sig.state, timer: sig.timer
        }))
    });
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const now = performance.now();
    const rawDt = (now - this.lastFrameTime) / 1000;
    let dt = Math.min(rawDt, 0.05);
    // Brief slow-motion beat on chain milestones.
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= dt;
      dt *= 0.35;
    }
    this.lastFrameTime = now;
    const active = this.running && ['DELIVERING', 'EXPLORING'].includes(this.gameMode.state) && !this.paused && !this.mapOpen && !this.stationOpen && !this.trainRide?.active && !this.deck?.active && !this.shopVisit?.active && !this.photo?.active && this.ui.shopModal.classList.contains('hidden') && !document.hidden;
    this.updateAudioListener(dt, active);
    // Tips, subtitles and phone calls stay out of the way of menus and result dialogs.
    const menuUp = this.running && !active;
    if (menuUp !== this.menuUp) {
      this.menuUp = menuUp;
      document.body.classList.toggle('menu-open', menuUp);
    }
    if (this.running !== this.inRide) {
      this.inRide = this.running;
      document.body.classList.toggle('in-ride', this.running);
    }
    if (this.running) this.updateHudFocus(dt, active);
    if (this.running && document.body.classList.contains('touch-enabled')) this.updateTouchInteract();
    this.artDirection.update(dt, this.controller.position);
    this.timeWeather?.updateSky(dt, this.camera, this.artDirection);
    if (this.timeWeather) this.postFx?.setGradeFromSky(this.timeWeather.sky);
    if (this.timeWeather) {
      this.wetRoad ||= new WetRoad(this.scene);
      this.wetRoad.update(dt, !!this.timeWeather.currentMode?.rain, this.timeWeather.sky.cityGlow);
    }
    if (this.timeWeather && this.scooter) {
      this.nightLights ||= new NightLights(this.scene, this.factory, this.factory.lampHeads, { shopSpill: !this.cityData?.real, spillStrips: this.city?.shopFronts || [], placeLights: this.cityData?.real ? [] : classicPlaceLights() }); // the shop-light strips follow the original avenue
      this.nightLights.update(this.timeWeather.sky.cityGlow, { position: this.scooter.position, heading: this.scooter.rotation.y }, this.running, this.traffic, this.outerTraffic?.lit || null, this.wetRoad?.wetness || 0);
    }
    if (!this.paused) this.city?.dressing?.update(dt);
    this.streetLife.update(dt, this.controller, active);
    if (active) this.updateShrinesAndRadio(dt);
    if (active) this.updateRoadside(dt);
    if (active && this.cityData.real) { this.updateRealSignals(dt); this.updateRealPolice(dt); }
    this.worldMap.update(active);
    // Keep the high-resolution shadow area around the player, not the whole map.
    // The light sits on the sun (or moon) side so shadows agree with the sky.
    this.timeWeather?.placeLight(this.controller.position);

    if (active) {
      const isOnFoot = this.taiwanSandbox?.playerMode === 'on_foot';
      // Apply wind before collision resolution so gusts cannot push through walls.
      this.countySystem?.update(dt);
      this.rideDistance = isOnFoot ? 0 : (this.rideDistance || 0) + Math.abs(this.controller.speed) * dt;
      if (!isOnFoot) {
        // 1. Vehicle Physics (with solid obstacle & wall colliders, road patches & speed bumps)
        this.controller.update(
          dt,
          this.cityData.bounds,
          this.cityData.gutters,
          this.cityData.colliders,
          this.cityData.roadPatches,
          this.cityData.speedBumps
        );

        // 2. Boba Liquid Sloshing Physics & 3D Rear Cargo Physical Sync
        if (this.gameMode.state === 'DELIVERING') {
          // On a side job the order waits: food that spoils with time waits too (spills and bumps still count).
          const decayScale = this.boba.decayScale;
          if (this.gameMode.clockHeld) this.boba.decayScale = 0;
          this.boba.update(
            dt,
            this.controller.speed,
            this.controller.rollAngle,
            this.controller.yawRate,
            this.controller.bumpJolt,
            this.controller.position,
            this.controller.getForwardVector()
          );
          this.boba.decayScale = decayScale;
          this.controller.mesh?.syncCargoCondition?.(
            this.boba,
            dt,
            this.controller.rollAngle,
            this.controller.bumpJolt,
            this.controller.longAccel
          );
        }

        // Update 3D Handlebar Smartphone GPS Turn-by-Turn Navigation Screen
        this.controller.updateGpsNavigation?.(
          this.gameMode.currentTarget?.pos,
          this.gameMode.currentTarget?.name,
          this.routeTurnHint()
        );
      } else {
        // Silence parked scooter engine while walking on foot
        this.controller.speed = 0;
        this.controller.longAccel = 0;
        this.sound?.updateEngine(0, false, false, false);
      }

      // 3. County System & Weather Particle Simulation

      // 3.5. Time & Atmosphere System (Thunderstorms, Lightning)
      if (this.timeWeather) {
        this.timeWeather.update(dt);
        this.controller.isStormWeather = !!this.timeWeather.currentMode?.rain;
        this.controller.isTyphoonWeather = !!this.timeWeather.currentMode?.typhoon;
      }

      // Live Achievement Milestones
      if (!isOnFoot && this.gameMode.state === 'DELIVERING' && this.controller.isNitro && this.controller.getSpeedKmH() >= 115) {
        this.achievementManager?.addProgress('NITRO_OVERDRIVE', 1);
      }
      if (!isOnFoot && this.gameMode.state === 'DELIVERING' && this.controller.isOnGutter) {
        this.achievementManager?.addProgress('GUTTER_GOD', dt);
      }

      // 4. Traffic System & AI (with Two-Stage Hook Turn Waiting Boxes)
      this.traffic.update(dt, this.controller, this.countySystem?.currentCounty?.id, this.cityData.hookTurnBoxes);
      this.outerSignals?.update(dt);

      // Ambient cars and pedestrians on the outer roads.
      this.outerTraffic?.update(dt, isOnFoot
        ? { x: this.taiwanSandbox.footPos.x, z: this.taiwanSandbox.footPos.z, speed: 0, controller: null }
        : { x: this.controller.position.x, z: this.controller.position.z, speed: Math.abs(this.controller.speed), controller: this.controller });

      // Traffic and people have moved: keep the rider out of them. (On foot,
      // the sandbox does this for the walker.)
      if (!isOnFoot) this.controller.collideBodies(this.solids);

      // Outer-map challenges: ring time trial and neighbourhood stamps.
      const ridePos = isOnFoot ? this.taiwanSandbox.footPos : this.controller.position;
      this.ringRace?.update(dt, isOnFoot ? null : ridePos);
      this.districtDiscovery?.update(ridePos);

      // A crash forfeits the unbanked stunt chain bonus.
      if (this.controller.isCrashed && !this.wasCrashed) {
        this.gameMode.breakChain();
        if (this.gameMode.state === 'DELIVERING') this.boba.applyCrash(this.controller.lastCrashSpeed);
      }
      this.wasCrashed = this.controller.isCrashed;

      // 4. Game Mission Loop (Paused during GTA prologue walk until scooter is boarded)
      // No police chase until the rider has finished the delivery lesson once.
      this.traffic.policeLenient = !this.tutorial?.completed.has('deliver');
      if (!this.taiwanSandbox?.prologueActive) {
        const missionPos = isOnFoot ? this.taiwanSandbox.footPos : this.controller.position;
        // A taxi fare or an NPC errand has its own clock; the delivery order (and its rival) waits meanwhile,
        // so taking a side job never times an order out.
        this.gameMode.clockHeld = sideJobActive(this.taiwanSandbox) || !!this.roadside?.holding;
        this.ui.timerDisplay?.parentElement?.classList.toggle('timer-held', this.gameMode.clockHeld && this.gameMode.state === 'DELIVERING');
        this.gameMode.update(dt, missionPos, isOnFoot ? 0 : this.controller.speed);
        // Waiting at a red light does not eat the delivery clock, so obeying it is never the losing move.
        if (!isOnFoot && this.gameMode.state === 'DELIVERING' && this.controller.getSpeedKmH() <= 8
          && this.redLightAhead(RED_WAIT_RANGE)) {
          this.gameMode.timeRemaining += dt;
          if (this.gameMode.rival) this.gameMode.rival.elapsed = Math.max(0, this.gameMode.rival.elapsed - dt);
        }
      }
      this.updateRoute(dt, isOnFoot ? this.taiwanSandbox.footPos : this.controller.position);
      this.updateRouteChevrons(dt);
      // The shop's light column stands between the chase camera and a rider who has just
      // set off, washing the first view of every shift in green. Up close only its ground
      // ring stays.
      const beacon = this.cityData.pickupBeacon;
      if (beacon) {
        const column = beacon.userData.column ||= beacon.children.find(c => c.geometry?.type === 'CylinderGeometry');
        if (column) column.visible = beaconColumnVisible(this.camera.position, beacon.position);
      }

      // 4.5. Taiwan GTA Sandbox System (On-Foot, Quests, Hijacking, Wanted & Speech)
      this.taiwanSandbox?.update(dt, this.controller.keys, this.cityData.colliders);
      this.tutorial?.update(dt, { sandbox: this.taiwanSandbox, controller: this.controller, gameMode: this.gameMode });
      this.story?.update(dt, isOnFoot ? this.taiwanSandbox.footPos : this.controller.position);
      const sb = this.taiwanSandbox;
      const playerPos = sb?.playerMode === 'on_foot' ? sb.footPos : this.controller.position;
      this.city?.dressing?.checkCurbHits(playerPos, this.controller.getForwardVector(), isOnFoot ? 0 : this.controller.getSpeedKmH());
      this.city?.dressing?.updateCurb(dt, playerPos);
      this.city?.dressing?.updateScooterLod(this.camera.position);

      // 5. Camera Follow
      this.updateCamera(dt);

      // 6. 2D Interactive Boba Cup Canvas
      this.boba.renderCanvas(this.bobaCanvas);

      // 7. Radar Mini-Map
      this.renderRadar();

      // 7.5 外送班表 clock (only while actually delivering)
      if (this.gameMode.state === 'DELIVERING' && !this.taiwanSandbox?.prologueActive) {
        this.grantChallengeReward(this.shift.update(dt, this.gameMode.totalEarnings, this.gameMode.chainCount));
      }
      this.updateShiftHud();

      // 8. HUD Numbers & Bars
      this.updateHUD();
      this.updateChainMeter();
      this.updateOrderTypeHud();
    }

    // 9. Update Multiplayer State and Synchronization
    this.network?.update(dt, this.controller);

    if (this.ringRace) this.ringRace.hud.hidden = !this.running;
    // Judge frame rate only while riding; menus and the map idle at their own pace.
    if (active) {
      const ratio = this.adaptiveRes?.sample(rawDt);
      if (ratio) this.applyPixelRatio(ratio);
    }

    this.updateDeckView(dt);
    this.updatePhotoView(dt);
    this.updateShopVisit(dt);
    this.updateTrainRide(dt);
    // Pick up objects spawned after load (remote riders, events) every ~2 s.
    if (this.culler) {
      this.cullerCollectTimer = (this.cullerCollectTimer || 0) - dt;
      if (this.cullerCollectTimer <= 0) { this.cullerCollectTimer = 2; this.culler.collect(); }
      this.culler.update();
    }
    this.postFx.render();
    if (this.photoWanted && this.photo?.active) this.savePhoto();
  }

  setupMultiplayerUIEvents() {
    const randomCallsigns = [
      '北宜過彎王', '台南全糖衝鋒', '大橋頭老司機', '熊貓傳奇猴',
      '瓦斯桶飆客', '永和迷宮車神', '三重大甩尾阿伯', '逢甲夜市鑽縫手',
      '忠孝東路九遍猴', '九天玄女下凡', '粉紅超跑香燈腳', '平交道極限阿伯'
    ];

    // Open Modal
    const openMpModal = () => {
      this.ui.mpModal?.classList.remove('hidden');
    };
    this.ui.btnOpenMp?.addEventListener('click', openMpModal);
    this.ui.btnHudMp?.addEventListener('click', openMpModal);
    this.ui.btnPauseMp?.addEventListener('click', openMpModal);

    // Close Modal
    this.ui.mpBtnCloseModal?.addEventListener('click', () => {
      this.ui.mpModal?.classList.add('hidden');
    });

    // Callsign input & randomizer
    this.ui.mpCallsignInput?.addEventListener('input', (e) => {
      this.network?.setCallsign(e.target.value);
    });
    this.ui.mpBtnRandomName?.addEventListener('click', () => {
      const chosen = randomCallsigns[Math.floor(Math.random() * randomCallsigns.length)];
      if (this.ui.mpCallsignInput) this.ui.mpCallsignInput.value = chosen;
      this.network?.setCallsign(chosen);
      this.sound?.playCoinPickup();
    });

    // Scheme Tab Switching
    this.ui.tabBtnSchemeA?.addEventListener('click', () => {
      this.ui.tabBtnSchemeA.classList.add('active');
      this.ui.tabBtnSchemeB.classList.remove('active');
      this.ui.tabPaneSchemeA.classList.remove('hidden');
      this.ui.tabPaneSchemeB.classList.add('hidden');
    });

    this.ui.tabBtnSchemeB?.addEventListener('click', () => {
      this.ui.tabBtnSchemeB.classList.add('active');
      this.ui.tabBtnSchemeA.classList.remove('active');
      this.ui.tabPaneSchemeB.classList.remove('hidden');
      this.ui.tabPaneSchemeA.classList.add('hidden');
    });

    // Option A: Host Room
    this.ui.mpBtnHostRoom?.addEventListener('click', () => {
      this.sound?.playCoinPickup();
      this.network?.startWebRTC('host');
      if (this.ui.mpHostCodeDisplay && this.network) {
        this.ui.mpHostCodeDisplay.classList.remove('hidden');
        if (this.ui.mpCurrentRoomCode) this.ui.mpCurrentRoomCode.innerText = this.network.roomCode;
      }
    });

    // Option A: Copy Code
    this.ui.mpBtnCopyCode?.addEventListener('click', () => {
      if (!this.network?.roomCode) return;
      navigator.clipboard?.writeText(this.network.roomCode);
      if (this.ui.mpBtnCopyCode) {
        this.ui.mpBtnCopyCode.innerText = '✅ 已複製！';
        setTimeout(() => {
          if (this.ui.mpBtnCopyCode) this.ui.mpBtnCopyCode.innerText = '📋 複製';
        }, 1500);
      }
      this.showFineToast(`房間代碼【${this.network.roomCode}】已複製到剪貼簿！`, 'info');
    });

    // Option A: Join Room
    this.ui.mpBtnJoinRoom?.addEventListener('click', () => {
      const code = this.ui.mpInputJoinCode?.value?.trim();
      if (!code) {
        this.showFineToast('請輸入 6 碼房間代碼！', 'warn');
        return;
      }
      this.sound?.playCoinPickup();
      this.network?.startWebRTC('join', code);
    });

    // Option B: Connect WebSocket
    this.ui.mpBtnConnectWs?.addEventListener('click', () => {
      const url = this.ui.mpWsUrlInput?.value?.trim() || 'ws://localhost:8080';
      this.sound?.playCoinPickup();
      this.network?.startWebSocket(url);
    });

    // Option B: Presets
    document.querySelectorAll('.mp-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const url = btn.dataset.url;
        if (this.ui.mpWsUrlInput) this.ui.mpWsUrlInput.value = url;
        this.sound?.playCoinPickup();
        this.network?.startWebSocket(url);
      });
    });

    // Disconnect
    this.ui.mpBtnDisconnect?.addEventListener('click', () => {
      this.network?.disconnect();
      if (this.ui.mpHostCodeDisplay) this.ui.mpHostCodeDisplay.classList.add('hidden');
    });

    // Start Driving with peers
    this.ui.mpBtnStartDriving?.addEventListener('click', () => {
      this.ui.mpModal?.classList.add('hidden');
      if (!this.running || this.gameMode.state === 'START') {
        this.ui.btnStart?.click();
      } else {
        this.setPaused(false);
      }
      this.showFineToast('街區連線競速開始！出發！', 'info');
    });
  }

  updateMultiplayerUI(status, text, mode) {
    if (this.ui.mpStatusDot) {
      this.ui.mpStatusDot.className = `status-dot ${status}`;
    }
    if (this.ui.mpStatusText) {
      this.ui.mpStatusText.innerText = text;
    }
    if (this.ui.btnHudMp) {
      const modeLabel = status === 'connected' ? (mode === 'webrtc' ? 'P2P' : '大廳') : '';
      this.ui.btnHudMp.innerText = status === 'connected' ? `🌐 ${modeLabel}連線中` : '🌐 車友連線';
      this.ui.btnHudMp.style.borderColor = status === 'connected' ? '#10b981' : 'rgba(137, 210, 186, 0.45)';
    }
    if (status === 'connected') {
      this.ui.mpBtnDisconnect?.classList.remove('hidden');
    } else if (status === 'disconnected') {
      this.ui.mpBtnDisconnect?.classList.add('hidden');
    }
  }

  updateMultiplayerRoster(peers) {
    if (this.ui.mpRacersCount) {
      this.ui.mpRacersCount.innerText = `車友人數：${peers.length} 人`;
    }
    if (!this.ui.mpRacersList) return;
    if (peers.length === 0) {
      this.ui.mpRacersList.innerHTML = `<div class="mp-empty-roster">尚未連線任何遠端車手，選擇上方方案開始同飆！</div>`;
      return;
    }
    this.ui.mpRacersList.innerHTML = peers.map(p => `
      <div class="mp-racer-chip">
        <span>🛵</span>
        <b>${p.callsign || '車友'}</b>
        <small style="color:#94a3b8">(${p.vehicle || 'cygnus'})</small>
      </div>
    `).join('');
  }

  initRouteChevrons() {
    this.routeChevronsGroup = new THREE.Group();
    this.routeChevronsGroup.name = 'routeChevrons';
    this.routeChevronsGroup.visible = false;
    this.routeChevrons = [];

    const baseChevronMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    for (let i = 0; i < 10; i++) {
      const chev = new THREE.Group();
      const chevronMat = baseChevronMat.clone();
      const barGeo = new THREE.PlaneGeometry(0.32, 1.1);
      barGeo.rotateX(-Math.PI / 2);

      const leftBar = new THREE.Mesh(barGeo, chevronMat);
      leftBar.rotation.y = -Math.PI / 4;
      leftBar.position.set(-0.42, 0, 0);

      const rightBar = new THREE.Mesh(barGeo, chevronMat);
      rightBar.rotation.y = Math.PI / 4;
      rightBar.position.set(0.42, 0, 0);

      chev.add(leftBar, rightBar);
      chev.position.y = 0.04;
      this.routeChevronsGroup.add(chev);
      this.routeChevrons.push(chev);
    }
    this.scene.add(this.routeChevronsGroup);
  }

  // One street planner for the delivery route and the police. Built on first
  // use so every static collider is already in place.
  // The red light the rider is approaching: the avenue's signals, or on a real
  // district the stop line of the approach they are in. { dist, seconds } or null.
  redLightAhead(range = 60) {
    if (this.cityData.real) return redStopAhead(this.cityData.signalStops || [], this.controller.position, this.controller.heading, range);
    return this.traffic.redLightAhead(this.controller, range);
  }

  streetPlanner() {
    this.routePlanner ||= new RoutePlanner({
      bounds: this.cityData.bounds, colliders: this.cityData.colliders, roads: this.cityData.roads,
      roadOffset: this.cityData.roadOffset,
      hazards: this.traffic?.routeHazards?.() || []
    });
    return this.routePlanner;
  }

  // Street route to the current delivery target (see game/RoutePlanner.js).
  updateRoute(dt, pos) {
    const target = this.gameMode.state === 'DELIVERING' && !this.taiwanSandbox?.prologueActive ? this.gameMode.currentTarget?.pos : null;
    if (!target) { this.routeGuide?.clear(); return; }
    if (!this.routeGuide) this.routeGuide = new RouteGuide(this.streetPlanner());
    this.routeGuide.update(dt, pos, target);
  }

  deliveryGuidance() {
    const g = this.gameMode;
    if (g.state !== 'DELIVERING' || !g.currentTarget) return '';
    const onFoot = this.taiwanSandbox?.playerMode === 'on_foot';
    const pos = onFoot ? this.taiwanSandbox.footPos : this.controller.position;
    const heading = onFoot ? (this.taiwanSandbox.footHeading ?? this.controller.heading) : this.controller.heading;
    // A red light ahead takes over the line while it matters (nothing extra on screen).
    const red = onFoot ? null : this.redLightAhead();
    if (red && (this.controller.getSpeedKmH() > 8 || red.dist > RED_WAIT_RANGE)) return `🔴 前方 ${Math.max(5, Math.round(red.dist / 5) * 5)}m 紅燈 · 停等線前停車`;
    if (red) return `🔴 紅燈 ${red.seconds} 秒 · 停等不扣時間`;
    // Real districts: people on a signalled crossing ahead (RealTraffic.crosserAhead).
    if (!onFoot && this.controller.getSpeedKmH() > 18 && this.outerTraffic?.crosserAhead?.(this.controller) != null) return '🚸 前方有行人過馬路 · 減速禮讓';
    const hook = onFoot ? null : this.hookTurnAhead();
    if (hook != null) return `↰ 前方 ${Math.max(10, Math.round(hook / 10) * 10)}m 要兩段式左轉 · 直走進待轉區停一下`;
    const rule = onFoot ? null : this.traffic.ruleAhead(this.controller);
    if (rule?.kind === 'crosswalk') return '🚸 前方有行人過馬路 · 減速禮讓';
    if (rule?.kind === 'checkpoint') return '👮 前方臨檢 · 減速通過，停車受檢有獎金';
    if (rule?.kind === 'sobriety') return '👮 前方酒測站 · 慢到 20 以下通過有獎金';
    if (rule?.kind === 'camera') return '📸 前方測速照相 · 限速 60';
    return guidanceText({
      distance: Math.hypot(g.currentTarget.pos.x - pos.x, g.currentTarget.pos.z - pos.z),
      radius: g.deliveryRadius,
      speed: onFoot ? 0 : this.controller.speed,
      heading,
      guide: this.routeGuide?.path ? this.routeGuide : null
    });
  }

  // Next-turn arrow for the handlebar phone; null lets it fall back to the bearing.
  routeTurnHint() {
    const guide = this.routeGuide;
    if (!guide?.path) return null;
    const diff = Math.atan2(Math.sin(guide.startAngle() - this.controller.heading), Math.cos(guide.startAngle() - this.controller.heading));
    if (Math.abs(diff) > Math.PI * 0.72) return { arrow: '↩', text: '找路口迴轉' };
    const turn = guide.turn;
    if (!turn) return { arrow: '↑', text: '保持直行' };
    const near = turn.dist < 30;
    if (turn.side === 'left') return { arrow: near ? '↰' : '↑', text: near ? '前方左轉' : `${Math.round(turn.dist / 10) * 10}m 後左轉` };
    return { arrow: near ? '↱' : '↑', text: near ? '前方右轉' : `${Math.round(turn.dist / 10) * 10}m 後右轉` };
  }

  updateRouteChevrons(dt) {
    if (!this.routeChevronsGroup) return;
    const path = this.routeGuide?.path;
    const isDelivering = this.gameMode.state === 'DELIVERING' && Boolean(this.gameMode.currentTarget?.pos) && Boolean(path);
    this.routeChevronsGroup.visible = isDelivering;
    if (!isDelivering) return;

    // Chevrons flow along the street route, bending round the next corner.
    const spacing = 4.2;
    this.chevronAnim = ((this.chevronAnim || 0) + dt * 5) % spacing;
    const s0 = this.routeGuide.s;
    const remaining = this.routeGuide.remaining;
    const count = this.routeChevrons.length;
    this.routeChevrons.forEach((chev, idx) => {
      const offset = 3.5 + idx * spacing + this.chevronAnim;
      if (offset >= remaining - 1.5) { chev.visible = false; return; }
      const p = pointAt(path, s0 + offset);
      chev.visible = true;
      chev.position.set(p.x, 0.06, p.z);
      chev.rotation.y = p.angle;
      // Fade in at the rider and out at the far end so the loop does not pop.
      const t = (idx * spacing + this.chevronAnim) / (count * spacing);
      const opacity = Math.max(0.12, Math.sin(Math.min(1, t) * Math.PI) * 0.9);
      chev.children.forEach(c => { c.material.opacity = opacity; });
    });
  }

  onResize() {
    if (!this.camera || !this.renderer) return;
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.postFx?.setSize(window.innerWidth, window.innerHeight);
  }
}

// Start application on load
window.addEventListener('DOMContentLoaded', () => {
  const app = new GameApp();
  window.app = app;
  window.game = app;
  app.ready.then(() => app.animate()).catch((err) => {
    console.error('Game init failed:', err);
    const loader = document.getElementById('game-loader');
    const title = document.getElementById('loader-stage-title');
    if (title) title.innerText = '載入失敗，請重新整理頁面';
    loader?.classList.remove('fade-out');
  });
});
