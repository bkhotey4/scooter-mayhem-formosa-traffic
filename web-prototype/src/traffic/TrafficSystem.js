// TrafficSystem.js - Chaotic Taiwanese Traffic Events & AI Spawner
import * as THREE from 'three';
import { CIYOU_TEMPLE } from '../city/ExplorationWorld.js';

// Roadside shops on the 12 m back streets (x = ±65) stand against the building line
// (x = ±75), clear of the carriageway. The rider triggers them from the near lane.
const SHOP_SETBACK = 8.5;
export const kerbsideX = x => x + Math.sign(x) * SHOP_SETBACK;
const passingPoint = cfg => new THREE.Vector3(cfg.x + Math.sign(cfg.x) * 3.2, 0, cfg.z);

export class TrafficSystem {
  constructor(scene, modelFactory, soundManager) {
    this.scene = scene;
    this.factory = modelFactory;
    this.sound = soundManager;

    // Traffic Collections
    this.alphards = [];
    this.taxis = [];
    this.trucks = [];
    this.grandmas = [];
    this.dogs = [];
    this.droplets = [];
    this.speedCameras = [];
    this.snitches = [];
    this.templeParades = [];
    this.firecrackers = [];
    this.potholes = [];
    this.manholeCovers = [];
    this.tricycles = [];
    this.soundTrucks = [];
    this.steelPlates = [];
    this.photographers = [];
    this.betelNutKiosks = [];
    this.glassBetelNutKiosks = [];
    this.towTrucks = [];
    this.constructionZones = [];
    this.streetCats = [];
    this.floodgates = [];
    this.pigeonFlocks = [];
    this.gasStations = [];
    this.arcadeCorridors = [];
    this.breakfastShops = [];
    this.pinballStalls = [];
    this.fruitStalls = [];
    this.barberShops = [];
    this.earthGodShrines = [];
    this.sausageCarts = [];
    this.scooterRepairShops = [];
    this.herbalTeaShops = [];
    this.raincoatVendors = [];
    this.postalScooters = [];
    this.weddingCars = [];
    this.taipowerBucketTrucks = [];
    this.mrtViaducts = [];
    this.bbqCornStalls = [];
    this.sugarCaneCarts = [];
    this.tamsuiBridges = [];
    this.shilinArchways = [];
    this.maokongTeaHouses = [];
    this.sanchongMarkets = [];
    this.musicCenters = [];
    this.zooPlazas = [];
    this.floodwayParks = [];
    this.softwareParks = [];
    this.tourBuses = [];
    this.faCaiTrucks = [];
    this.guanJiangShous = [];
    this.thsrViaducts = [];
    this.youbikeStations = [];
    this.clawArcades = [];
    this.etagGantries = [];
    this.lionDanceTroupes = [];
    this.ringTossStalls = [];
    this.bapuTricycles = [];
    this.cementMixers = [];
    this.wheelCakeCarts = [];
    this.waterfallWeaveCount = 0;
    this.waterfallComboAwarded = false;
    this.roastChickenPickups = [];
    this.policeCheckpoints = [];
    this.spikeStrips = [];
    this.transformerBoxes = [];
    this.recyclingBins = [];
    this.corrugatedSheets = [];
    this.busStops = [];
    this.gasScooters = [];
    this.clawMachines = [];
    this.rainPuddles = [];
    this.catsEyes = [];
    this.shavedIceStalls = [];
    this.commuterScooters = [];
    this.streetHogs = [];
    this.garbageTrucks = [];
    this.rivalMonkeys = [];
    this.marketStalls = [];
    this.pinkSupercars = [];
    this.puddles = [];
    this.pedestrians = [];
    this.pursuitCruiser = null;
    this.pursuitActive = false;
    this.pursuitSpeed = 0;
    this.pursuitPos = new THREE.Vector3(0, 0, -200);
    this.pursuitTimer = 0;
    this.pursuitLoseSightTimer = 0;
    this.wantedHeat = 0;
    this.wantedDecayTimer = 0;
    this.trafficSignals = [];
    this.tainanRoundabout = null;
    this.roundaboutTimer = 0;
    this.roundaboutAwarded = false;
    this.banquets = [];
    this.railwayCrossing = null;
    this.expressTrain = null;
    this.railwayState = 'IDLE';
    this.railwayTimer = 16.0;
    this.trainX = -85.0;
    this.trainSpeed = 34.0;
    this.railwayBellTimer = 0;
    this.railwayFlasherPhase = 0;
    this.railwayAwarded = false;
    this.railwayStopYieldAwarded = false;
    this.intersectionCheckers = [
      { z: -230, timer: 0 },
      { z: -115, timer: 0 },
      { z: 0, timer: 0 },
      { z: 115, timer: 0 },
      { z: 230, timer: 0 }
    ];

    // Uncle Ming's Tire Pitstop & Sobriety Checkpoint
    this.airPitstopPos = new THREE.Vector3(-6.2, 0, 148);
    this.airPitstopCooldown = 0;
    this.sobrietyStationPos = new THREE.Vector3(2.5, 0, 45);
    this.sobrietyStationChecked = false;

    // Collision & Event Callbacks
    this.onComboEvent = null; // callback (title, points)
    this.onWaterDropHit = null; // callback for visor splatter
    this.onVisorClean = null; // callback to clear visor splatter
    this.onPuddleSplash = null; // callback for puddle splash
    this.onFineEvent = null; // callback (reason, amount)
    this.onScreenFlash = null; // callback for camera flash
    this.onBobaHeal = null; // callback to restore boba seal HP
    this.onWantedChange = null; // callback (heatLevel 0-3)
    this.onStuntPhoto = null; // callback ({ rating, leanDeg, speedKmH, stuntType, bounty })
    this.onBonusCash = null; // callback (amount)
  }

  // Real-street districts (city/real/RealDistrict.js) have none of the hand-placed
  // events of the original avenue: nothing is spawned, and the checks tied to
  // its fixed junctions and stations are switched off.
  useRealStreets({ offCarriageway = null } = {}) {
    this.realStreets = true;
    this.offCarriageway = offCarriageway;
    this.intersectionCheckers = [];
    this.airPitstopPos = null;
    this.sobrietyStationPos = null;
  }

  // Moves a street actor forward by `dist`. On the original avenue that is
  // straight down z (wrapping at the far end); on a real district the actor has
  // a `rail` (see putOnRails) and follows its lane round the corners.
  // sway: { base, offset } sideways position (the avenue's x). Returns the
  // heading the actor faces: 0 on the avenue.
  rideAlong(e, pos, dist, sway = null, wrap = true) {
    const r = e.rail;
    if (!r) {
      pos.z += dist;
      if (wrap && pos.z > 175) pos.z = -175;
      if (sway) pos.x = sway.base + sway.offset;
      return 0;
    }
    const p = this.advanceRail(r, dist);
    // Right of travel is positive here; the avenue's +x was the rider's left.
    const off = (r.side || 0) - (sway ? sway.offset : 0);
    pos.x = p.x - p.dz * off;
    pos.z = p.z + p.dx * off;
    return p.heading;
  }

  // Real districts: give the moving actors (grandmas, garbage trucks, rival
  // riders, gas scooters, cardboard tricycles, the Mazu procession) a lane to
  // follow. `lanes` are RealTraffic's linked lanes; advanceRail is its helper.
  putOnRails(lanes, advanceRail) {
    this.advanceRail = advanceRail;
    const pick = (kinds, minWidth, i) => {
      const fit = lanes.filter(l => kinds.includes(l.road.kind) && l.road.w >= minWidth && l.len > 80);
      return fit.length ? fit[(i * 7 + 3) % fit.length] : null;
    };
    const plans = [
      [this.grandmas, ['tertiary', 'residential'], 6, 0.8],
      [this.garbageTrucks, ['tertiary', 'residential'], 7, 0],
      [this.rivalMonkeys, ['primary', 'secondary'], 9, 0],
      [this.gasScooters, ['tertiary', 'residential'], 6, 0.6],
      [this.tricycles, ['residential', 'living_street', 'service', 'tertiary'], 5, 0.5],
      [this.pinkSupercars, ['primary'], 12, 0]
    ];
    const rails = [];
    const avenue = pick(['primary', 'secondary'], 10, 5);
    this.commuterScooters.forEach((e, i) => {
      if (!avenue) return;
      e.rail = { lane: avenue, s: Math.min(avenue.len - 1, avenue.len * 0.2 + i * 7), side: [0.4, 1.9, -0.5, 1.2, 2.4][i % 5], minWidth: 10, speed: 0, length: 2 };
      const heading = this.rideAlong(e, e.pos, 0);
      e.mesh.rotation.y = heading;
    });
    plans.forEach(([list, kinds, minWidth, side], k) => list.forEach((e, i) => {
      const lane = pick(kinds, minWidth, i * 3 + k);
      if (!lane) return;
      e.rail = { lane, s: lane.len * (0.15 + ((i * 37 + k * 11) % 70) / 100), side, minWidth, speed: 0, length: 2 };
      rails.push(e.rail);
      // Stand on the lane straight away: they are spawned in a pile at the start,
      // and the start screen draws the street before the first update.
      const pos = e.pos || e.mesh.position;
      const heading = this.rideAlong(e, pos, 0);
      e.mesh.position.copy(pos);
      e.mesh.rotation.y = heading;
    }));
    return rails;
  }

  // Police for a real-street district: `chase` (traffic/RealChase.js) drives the
  // cruiser along the streets instead of the old straight avenue.
  useRealPolice(chase) {
    this.realChase = chase;
    if (!this.pursuitCruiser) {
      this.pursuitCruiser = this.factory.createPolicePatrolCar();
      this.pursuitCruiser.visible = false;
      this.scene.add(this.pursuitCruiser);
    }
  }

  // Populate street with parked cars & dynamic hazards
  spawnTrafficGrid(streetSegments = []) {
    this.spawnSegmentEvents(streetSegments);
    this.spawnAvenueEvents();
  }

  // Street events for a real-street district: the same per-segment spawning,
  // one event per record, then turned to `face` where the record gives it
  // (the old city only ever faced things east or west).
  // The cousin's tyre pump on a real district, on the pavement edge at (x, z).
  placeAirPitstop(x, z, face = 0) {
    const pump = this.factory.createAirCompressor?.();
    if (!pump) return null;
    pump.position.set(x, 0, z);
    pump.rotation.y = face;
    this.scene.add(pump);
    this.airPitstopPos = new THREE.Vector3(x, 0, z);
    this.airPitstopCooldown = 0;
    return pump;
  }

  // The breath-test station of a real district, in the kerb lane at (x, z)
  // and turned to its street. The rules and the lights are the old station's.
  placeSobrietyStation(x, z, face = 0) {
    const station = this.factory.createSobrietyCheckpoint?.();
    if (!station) return null;
    station.position.set(x, 0, z);
    station.rotation.y = face + Math.PI; // the sign faces the riders coming up the lane
    this.scene.add(station);
    this.sobrietyStationPos = new THREE.Vector3(x, 0, z);
    this.sobrietyStationChecked = false;
    return station;
  }

  spawnRealEvents(segments = []) {
    const lists = Object.values(this).filter(Array.isArray);
    for (const seg of segments) {
      const before = lists.map(l => l.length);
      this.spawnSegmentEvents([seg]);
      if (seg.face === undefined) continue;
      lists.forEach((l, i) => {
        for (let k = before[i]; k < l.length; k++) if (l[k]?.mesh?.isObject3D) l[k].mesh.rotation.y = seg.face;
      });
    }
  }

  // The events described by street-segment records (positions come from the records).
  spawnSegmentEvents(streetSegments = []) {
    streetSegments.forEach(seg => {
      // The rush-hour scooter pack, when a record asks for it (real districts;
      // the original avenue places its own in spawnAvenueEvents).
      for (let c = 0; c < (seg.commuters || 0); c++) this.spawnCommuter(c, seg.commuterX, seg.commuterZ);
      if (seg.hasSobrietyStation) this.placeSobrietyStation(seg.sobrietyX, seg.sobrietyZ, seg.sobrietyRot);
      // 1. Double-Parked Alphard / Van with dynamic opening doors
      if (seg.hasAlphard) {
        const van = this.factory.createAlphardVan();
        van.position.set(seg.alphardX, 0, seg.alphardZ);
        van.rotation.y = seg.alphardRot || 0;
        this.scene.add(van);

        this.alphards.push({
          mesh: van,
          doorPivot: van.getObjectByName('doorPivot'),
          hazardLights: van.getObjectByName('hazardLights'),
          triggered: false,
          doorAngle: 0,
          targetAngle: 0,
          dodgeAwarded: false,
          pos: new THREE.Vector3(seg.alphardX, 0, seg.alphardZ),
          rot: seg.alphardRot || 0
        });
      }

      // 2. Yellow Taxi
      if (seg.hasTaxi) {
        const taxi = this.factory.createTaxi();
        taxi.position.set(seg.taxiX, 0, seg.taxiZ);
        taxi.rotation.y = seg.taxiRot || 0;
        this.scene.add(taxi);
        this.taxis.push({ mesh: taxi, pos: taxi.position });
      }

      // 3. Small Blue Truck
      if (seg.hasTruck) {
        const truck = this.factory.createBlueTruck();
        truck.position.set(seg.truckX, 0, seg.truckZ);
        truck.rotation.y = seg.truckRot || 0;
        this.scene.add(truck);
        this.trucks.push({ mesh: truck, pos: truck.position });
      }

      // 4. Market Grandma (三寶阿嬤)
      if (seg.hasGrandma) {
        const grandma = this.factory.createGrandmaScooter();
        grandma.position.set(seg.grandmaX, 0, seg.grandmaZ);
        grandma.rotation.y = seg.grandmaRot || 0;
        this.scene.add(grandma);

        this.grandmas.push({
          mesh: grandma,
          pos: grandma.position,
          speed: 4.5, // ~16 km/h
          baseX: seg.grandmaX,
          baseZ: seg.grandmaZ,
          cutLeft: false,
          dodgeAwarded: false,
          blinker: grandma.getObjectByName('blinker') || grandma.userData.blinkerR,
          blinkerTimer: 0
        });
      }

      // 5. Stray Black Dog
      if (seg.hasDog) {
        const dog = this.factory.createBlackDog();
        dog.position.set(seg.dogX, 0, seg.dogZ);
        this.scene.add(dog);

        this.dogs.push({
          mesh: dog,
          state: 'idle', // idle, chasing, retreating
          timer: 0,
          basePos: new THREE.Vector3(seg.dogX, 0, seg.dogZ),
          tail: dog.getObjectByName('tail')
        });
      }

      // 6. AC Drip Zone
      if (seg.hasAcDrip) {
        this.droplets.push({
          x: seg.acX,
          z: seg.acZ,
          y: 7.5,
          mesh: this.createDropletMesh(seg.acX, 7.5, seg.acZ)
        });
      }

      // 7. Speed Trap Camera (科技執法測速照相機桿)
      if (seg.hasSpeedCamera) {
        const cam = this.factory.createSpeedCamera();
        cam.position.set(seg.camX, 0, seg.camZ);
        cam.rotation.y = seg.camRot || 0;
        this.scene.add(cam);
        this.speedCameras.push({
          mesh: cam,
          pos: new THREE.Vector3(seg.camX, 0, seg.camZ),
          flashMesh: cam.getObjectByName('flashMesh'),
          triggered: false,
          dodgeAwarded: false
        });
      }

      // 8. Citizen Snitch NPC (檢舉魔人)
      if (seg.hasSnitch) {
        const snitch = this.factory.createCitizenSnitch();
        snitch.position.set(seg.snitchX, 0, seg.snitchZ);
        snitch.rotation.y = seg.snitchX > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.scene.add(snitch);
        this.snitches.push({
          mesh: snitch,
          pos: new THREE.Vector3(seg.snitchX, 0, seg.snitchZ),
          flashBulb: snitch.getObjectByName('flashBulb'),
          recLed: snitch.getObjectByName('snitchRecLed'),
          blinkTimer: 0,
          triggered: false
        });
      }

      // 9. Temple Fair Parade (宮廟神轎隊伍 - 帶金碧輝煌七彩霓虹神轎)
      if (seg.hasTempleParade) {
        const parade = this.factory.createTempleSedanChair();
        parade.position.set(seg.templeX, 0, seg.templeZ);
        this.scene.add(parade);
        this.templeParades.push({
          mesh: parade,
          pos: new THREE.Vector3(seg.templeX, 0, seg.templeZ),
          baseX: seg.templeX,
          baseZ: seg.templeZ,
          face: seg.face || 0, // heading of its street (0 = the old avenue, along z)
          sway: seg.templeSway ?? 3.5,
          swayTimer: 0,
          sedanLeds: parade.getObjectByName('sedanLeds')
        });
      }

      // 10. Firecrackers Strip (大地雷紅色滾筒鞭炮)
      if (seg.hasFirecrackers) {
        const fc = this.factory.createFirecrackers(10);
        fc.position.set(seg.firecrackerX, 0, seg.firecrackerZ);
        this.scene.add(fc);
        this.firecrackers.push({
          mesh: fc,
          pos: new THREE.Vector3(seg.firecrackerX, 0, seg.firecrackerZ),
          length: 10,
          triggered: false
        });
      }

      // 11. Road Potholes (道路補丁坑洞)
      if (seg.hasPothole) {
        const pot = this.factory.createPothole();
        pot.position.set(seg.potholeX, 0, seg.potholeZ);
        this.scene.add(pot);
        this.potholes.push({
          mesh: pot,
          pos: new THREE.Vector3(seg.potholeX, 0, seg.potholeZ),
          radius: 1.0
        });
      }

      // 11.5. Taiwanese Cast-Iron Manholes (道路人孔蓋)
      if (seg.hasManhole) {
        const mh = this.factory.createManholeCover(seg.manholeType || 'taipower');
        mh.position.set(seg.manholeX, 0, seg.manholeZ);
        this.scene.add(mh);
        this.manholeCovers.push({
          mesh: mh,
          pos: new THREE.Vector3(seg.manholeX, 0, seg.manholeZ),
          radius: 0.65,
          utility: seg.manholeType || 'taipower',
          onCover: false,
          driftBonusAwarded: false
        });
      }

      // 12. Scrap Cardboard Tricycle (資源回收紙箱三輪車)
      if (seg.hasTricycle) {
        const tri = this.factory.createCardboardTricycle();
        tri.position.set(seg.tricycleX, 0, seg.tricycleZ);
        this.scene.add(tri);
        this.tricycles.push({
          mesh: tri,
          pos: new THREE.Vector3(seg.tricycleX, 0, seg.tricycleZ),
          stackPivot: tri.getObjectByName('cardboardStack'),
          swayTimer: Math.random() * 5,
          dodgeAwarded: false,
          speed: 2.2
        });
      }

      // 13. Broadcast Sound Truck (土窯雞/炭烤地瓜廣播發財車)
      if (seg.hasSoundTruck) {
        const truck = this.factory.createSoundTruck();
        truck.position.set(seg.soundTruckX, 0, seg.soundTruckZ);
        truck.rotation.y = Math.PI;
        this.scene.add(truck);
        this.soundTrucks.push({
          mesh: truck,
          pos: new THREE.Vector3(seg.soundTruckX, 0, seg.soundTruckZ),
          soundWaveRing: truck.getObjectByName('soundWaveRing'),
          waveScale: 1,
          broadcastCooldown: 2,
          honkGreeted: false
        });
      }

      // 14. Roadwork Steel Jump Plate (道路施工鋼板跳台)
      if (seg.hasSteelPlate) {
        const plate = this.factory.createRoadworkSteelPlate();
        plate.position.set(seg.plateX, 0, seg.plateZ);
        this.scene.add(plate);

        const strobes = [];
        plate.traverse(child => {
          if (child.name === 'hazardLight') strobes.push(child);
        });

        this.steelPlates.push({
          mesh: plate,
          pos: new THREE.Vector3(seg.plateX, 0, seg.plateZ),
          width: 3.6,
          length: 4.2,
          strobes,
          hazardTimer: 0,
          onPlate: false,
          jumpAwarded: false
        });
      }

      // 15. Trackside Photographer NPC (北宜追焦大砲手)
      if (seg.hasPhotographer) {
        const photo = this.factory.createTracksidePhotographer();
        photo.position.set(seg.photographerX, 0, seg.photographerZ);
        photo.rotation.y = seg.photographerX > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.scene.add(photo);
        this.photographers.push({
          mesh: photo,
          pos: new THREE.Vector3(seg.photographerX, 0, seg.photographerZ),
          flashBulb: photo.getObjectByName('flashBulb'),
          cooldown: 0
        });
      }

      // 16. Betel Nut Kiosk & Iced Water Nitro Station (雙子星檳榔攤 ＆ 結冰水)
      if (seg.hasBetelNut) {
        const kiosk = this.factory.createBetelNutKiosk();
        kiosk.position.set(seg.kioskX, 0, seg.kioskZ);
        kiosk.rotation.y = seg.kioskX > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.scene.add(kiosk);

        const bottle = kiosk.getObjectByName('nitroBottle');
        const peacock = kiosk.getObjectByName('peacockNeon');

        this.betelNutKiosks.push({
          mesh: kiosk,
          pos: new THREE.Vector3(seg.kioskX, 0, seg.kioskZ),
          bottleMesh: bottle,
          // Where the pickup floats, in the kiosk's own frame (set by the model).
          bottleHome: bottle ? bottle.position.clone() : new THREE.Vector3(2.4, 1.1, 0.5),
          peacockMesh: peacock,
          bottleActive: true,
          respawnTimer: 0
        });
      }

      // 17. Police DUI Breathalyzer Checkpoint (警察路檢酒測臨檢站)
      if (seg.hasPoliceCheckpoint) {
        const checkpoint = this.factory.createPoliceCheckpoint();
        checkpoint.position.set(seg.policeX, 0, seg.policeZ);
        this.scene.add(checkpoint);

        this.policeCheckpoints.push({
          mesh: checkpoint,
          pos: new THREE.Vector3(seg.policeX, 0, seg.policeZ),
          redStrobe: checkpoint.getObjectByName('lightbarRed'),
          blueStrobe: checkpoint.getObjectByName('lightbarBlue'),
          batonArm: checkpoint.getObjectByName('batonArmPivot'),
          checked: false,
          strobeTimer: 0,
          passAwarded: false,
          escapeAwarded: false
        });
      }

      // 18.5. Police Spike Strip (警方破胎釘刺帶)
      if (seg.hasSpikeStrip) {
        const strip = this.factory.createSpikeStrip();
        strip.position.set(seg.spikeStripX || 0, 0, seg.spikeStripZ);
        this.scene.add(strip);
        this.spikeStrips.push({
          mesh: strip,
          pos: new THREE.Vector3(seg.spikeStripX || 0, 0, seg.spikeStripZ),
          led: strip.getObjectByName('spikeLed'),
          strobeTimer: 0,
          triggered: false,
          evaded: false
        });
      }

      // 19. Street Tyrant Space Hogs (路霸佔位器：破辦公椅 / 水泥油漆桶 / 盆栽)
      if (seg.hasStreetHog) {
        const hog = this.factory.createStreetHogObstacle(seg.hogType);
        hog.position.set(seg.hogX, 0, seg.hogZ);
        this.scene.add(hog);
        this.streetHogs.push({
          mesh: hog,
          pos: new THREE.Vector3(seg.hogX, 0, seg.hogZ),
          type: seg.hogType,
          cleared: false
        });
      }

      // 20. Yellow Municipal Garbage Truck (清潔隊黃色垃圾車)
      if (seg.hasGarbageTruck) {
        const truck = this.factory.createGarbageTruck();
        truck.position.set(seg.garbageX, 0, seg.garbageZ);
        this.scene.add(truck);
        this.garbageTrucks.push({
          mesh: truck,
          pos: new THREE.Vector3(seg.garbageX, 0, seg.garbageZ),
          beaconL: truck.getObjectByName('garbageBeaconL'),
          beaconR: truck.getObjectByName('garbageBeaconR'),
          beaconTimer: 0,
          speed: 4.0, // 14.4 km/h
          chimeTimer: 0,
          dodgeAwarded: false
        });
      }

      // 21. Rival Delivery Monkey NPC (外送員雙開搶單猴子)
      if (seg.hasRivalMonkey) {
        const monkey = this.factory.createRivalDeliveryMonkey();
        monkey.position.set(seg.monkeyX, 0, seg.monkeyZ);
        this.scene.add(monkey);
        this.rivalMonkeys.push({
          mesh: monkey,
          pos: monkey.position,
          speed: 13.0, // ~47 km/h aggressive racer
          laneX: seg.monkeyX,
          swayTimer: Math.random() * 5,
          yellCooldown: 3,
          dodgeAwarded: false
        });
      }

      // 22. Night Market Pushcart Stalls (夜市特色流動攤販：香腸/地瓜球/臭豆腐)
      if (seg.hasMarketStall) {
        const stallType = seg.stallType !== undefined ? seg.stallType : Math.floor(Math.random() * 3);
        const stall = this.factory.createNightMarketStall(stallType);
        stall.position.set(seg.stallX, 0, seg.stallZ);
        stall.rotation.y = seg.stallX > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.scene.add(stall);
        this.marketStalls.push({
          mesh: stall,
          pos: new THREE.Vector3(seg.stallX, 0, seg.stallZ),
          type: stallType,
          dodgeAwarded: false
        });
      }

      // 23. Mazu Pink Supercar Procession (白沙屯/大甲媽祖「粉紅超跑」神轎隊伍)
      if (seg.hasPinkSupercar) {
        const mazu = this.factory.createPinkSupercarMazu();
        mazu.position.set(seg.mazuX, 0, seg.mazuZ);
        this.scene.add(mazu);
        this.pinkSupercars.push({
          mesh: mazu,
          pos: new THREE.Vector3(seg.mazuX, 0, seg.mazuZ),
          baseX: seg.mazuX,
          speed: 3.5, // fast energetic marching
          swayTimer: 0,
          gongTimer: 0,
          halo: mazu.getObjectByName('mazuHalo'),
          dodgeAwarded: false
        });
      }

      // 24. Taipower Landscape Transformer Box & Stunt Ramp (台電彩繪山水變電箱與特技跳台)
      if (seg.hasTransformerBox) {
        const tb = this.factory.createTaipowerTransformerBox();
        tb.position.set(seg.transformerX || -3.6, 0, seg.transformerZ);
        tb.rotation.y = seg.transformerRot || 0;
        this.scene.add(tb);
        this.transformerBoxes.push({
          mesh: tb,
          pos: new THREE.Vector3(seg.transformerX || -3.6, 0, seg.transformerZ),
          arcMesh: tb.getObjectByName('electricArc'),
          jumpAwarded: false,
          shockAwarded: false
        });
      }

      // 25. Wheeled Municipal Recycling Bins (環保局雙輪資源回收子母桶)
      if (seg.hasRecyclingBin) {
        const bin = this.factory.createRecyclingBin(seg.recyclingColor || 0xffd600);
        bin.position.set(seg.recyclingX || 3.4, 0, seg.recyclingZ);
        this.scene.add(bin);
        this.recyclingBins.push({
          mesh: bin,
          pos: new THREE.Vector3(seg.recyclingX || 3.4, 0, seg.recyclingZ),
          lid: bin.getObjectByName('binLid'),
          hit: false,
          dodgeAwarded: false
        });
      }

      // 26. Corrugated Galvanized Iron Roof Sheet Stunt Ramp (防颱鐵皮浪板特技跳台)
      if (seg.hasCorrugatedSheet) {
        const sheet = this.factory.createCorrugatedSheetHazard();
        sheet.position.set(seg.corrugatedX || 0, 0, seg.corrugatedZ);
        this.scene.add(sheet);
        this.corrugatedSheets.push({
          mesh: sheet,
          pos: new THREE.Vector3(seg.corrugatedX || 0, 0, seg.corrugatedZ),
          jumpAwarded: false,
          dodgeAwarded: false
        });
      }

      // 27. Taipei Smart Bus Stop Shelter (都會智慧型公車候車亭)
      if (seg.hasBusStop) {
        const busStop = this.factory.createBusStopShelter();
        busStop.position.set(seg.busStopX || 4.2, 0, seg.busStopZ);
        busStop.rotation.y = Math.PI;
        this.scene.add(busStop);
        this.busStops.push({
          mesh: busStop,
          pos: new THREE.Vector3(seg.busStopX || 4.2, 0, seg.busStopZ),
          passed: false
        });
      }

      // 28. Gas Cylinder Motorcycle & Gas Master Uncle (瓦斯行阿伯載鋼瓶機車)
      if (seg.hasGasScooter) {
        const gas = this.factory.createGasCylinderScooter();
        gas.position.set(seg.gasX || 1.6, 0, seg.gasZ);
        this.scene.add(gas);
        this.gasScooters.push({
          mesh: gas,
          pos: new THREE.Vector3(seg.gasX || 1.6, 0, seg.gasZ),
          speed: 6.8,
          vapor: gas.getObjectByName('gasVaporEmitter'),
          draftAwarded: false,
          honkGreeted: false,
          leaking: false
        });
      }

      // 29. Arcade Claw Machine Kiosk (24小時無人夾娃娃機)
      if (seg.hasClawMachine) {
        const cm = this.factory.createClawMachineKiosk();
        cm.position.set(seg.clawX || -4.5, 0, seg.clawZ);
        cm.rotation.y = seg.clawX > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.scene.add(cm);
        this.clawMachines.push({
          mesh: cm,
          pos: new THREE.Vector3(seg.clawX || -4.5, 0, seg.clawZ),
          grabber: cm.getObjectByName('clawGrabber'),
          played: false
        });
      }

      // 30. Curbside Rain Puddle (暴雨路面積水水窪)
      if (seg.hasRainPuddle) {
        const puddle = this.factory.createRainPuddle(seg.puddleRx || 1.8, seg.puddleRz || 2.4);
        puddle.position.set(seg.puddleX || 2.8, 0, seg.puddleZ);
        this.scene.add(puddle);
        this.rainPuddles.push({
          mesh: puddle,
          pos: new THREE.Vector3(seg.puddleX || 2.8, 0, seg.puddleZ),
          ripples: puddle.userData.ripples || [],
          splashed: false
        });
      }

      // 31. Double Yellow Line Cat's Eyes (雙黃線貓眼石反光標記群)
      if (seg.hasCatsEyes) {
        const ce = this.factory.createCatsEyesStrip(seg.catsEyesCount || 8, seg.catsEyesSpacing || 2.5);
        ce.position.set(0, 0, seg.catsEyesZ);
        this.scene.add(ce);
        this.catsEyes.push({
          mesh: ce,
          pos: new THREE.Vector3(0, 0, seg.catsEyesZ),
          rideTimer: 0,
          awarded: false
        });
      }

      // 32. Retro Shaved Ice Stall (古早味黑糖剉冰老攤車)
      if (seg.hasShavedIce) {
        const ice = this.factory.createShavedIceStall();
        ice.position.set(seg.iceX || -3.8, 0, seg.iceZ);
        ice.rotation.y = Math.PI / 2;
        this.scene.add(ice);
        this.shavedIceStalls.push({
          mesh: ice,
          pos: new THREE.Vector3(seg.iceX || -3.8, 0, seg.iceZ),
          wheel: ice.getObjectByName('shavedIceWheel'),
          dodgeAwarded: false,
          iceServed: false
        });
      }
    });
  }

  spawnCommuter(c, spawnX, spawnZ) {
    const commuter = this.factory.createPlayerScooter({ lights: false });
    // A mixed pack of everyday scooters rather than five copies of the player's.
    commuter.userData.setVehicle?.(['haomai', 'many', 'cygnus', 'breeze50', 'vespa'][c % 5]);
    commuter.position.set(spawnX, 0, spawnZ);
    commuter.scale.set(0.92, 0.92, 0.92);
    this.scene.add(commuter);

    this.commuterScooters.push({
      mesh: commuter,
      pos: commuter.position,
      speed: 9.0 + Math.random() * 3.5, // 32 - 45 km/h
      laneX: spawnX,
      swayTimer: Math.random() * 5,
      dodgeAwarded: false
    });
  }

  // Events hand-placed on the original city's avenue.
  spawnAvenueEvents() {
    // 18. Commuter Scooter Swarm (台北橋機車瀑布通勤大潮)
    for (let c = 0; c < 5; c++) {
      this.spawnCommuter(c, (c % 2 === 0 ? -2.6 : 2.6) + (Math.random() - 0.5) * 1.6, -120 + c * 50);
    }

    // 25. Ghost-Cutting Vegetable Market Grandmas (菜市場三寶阿嬤 50cc)
    const grandmaSpawns = [
      { x: 4.8, z: -60 },
      { x: 4.8, z: 40 }
    ];
    grandmaSpawns.forEach(sp => {
      const gMesh = this.factory.createGrandmaScooter();
      gMesh.position.set(sp.x, 0, sp.z);
      this.scene.add(gMesh);
      this.grandmas.push({
        mesh: gMesh,
        pos: gMesh.position,
        speed: 5.0,
        baseX: sp.x,
        baseZ: sp.z,
        cutLeft: false,
        dodgeAwarded: false,
        blinker: gMesh.userData.blinkerR || gMesh.getObjectByName('blinker'),
        blinkerTimer: 0
      });
    });

    // 26. Giant Road Puddles (暴雨深水坑 - 乘風破浪水花秀)
    const puddleSpawns = [
      { x: -1.8, z: -35 },
      { x: 2.2, z: 25 },
      { x: 0.0, z: 85 }
    ];
    puddleSpawns.forEach(sp => {
      const pMesh = this.factory.createWaterPuddle();
      pMesh.position.set(sp.x, 0, sp.z);
      this.scene.add(pMesh);
      this.puddles.push({
        mesh: pMesh,
        pos: pMesh.position,
        radius: 2.4,
        splashed: false
      });
    });

    // 27. Crosswalk Pedestrians (行人地獄斑馬線行人系統)
    const crosswalkConfigs = [
      { z: -121, startX: -4.2, dir: 1, type: 0, speed: 1.3 },  // Umbrella Auntie
      { z: -109, startX: 4.0, dir: -1, type: 1, speed: 1.1 },  // Elder with Pushcart
      { z: -6, startX: -3.8, dir: 1, type: 2, speed: 1.5 },   // Uncle with Shiba Inu
      { z: 6, startX: 4.2, dir: -1, type: 0, speed: 1.3 },    // Umbrella Auntie
      { z: 109, startX: -4.0, dir: 1, type: 1, speed: 1.1 },   // Elder with Pushcart
      { z: 121, startX: 3.6, dir: -1, type: 2, speed: 1.6 }    // Uncle with Shiba Inu
    ];

    crosswalkConfigs.forEach(cfg => {
      const ped = this.factory.createPedestrian(cfg.type);
      ped.position.set(cfg.startX, 0, cfg.z);
      ped.rotation.y = cfg.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      this.scene.add(ped);

      this.pedestrians.push({
        mesh: ped,
        pos: ped.position,
        dir: cfg.dir,
        speed: cfg.speed,
        crossZ: cfg.z,
        type: cfg.type,
        fineAwarded: false,
        yieldAwarded: false,
        waveTimer: 0
      });
    });

    // 28. High-Speed Police Pursuit Cruiser (高速巡邏警車追捕系統)
    this.pursuitCruiser = this.factory.createPolicePatrolCar();
    this.pursuitCruiser.visible = false;
    this.pursuitCruiser.position.set(0, 0, -200);
    this.scene.add(this.pursuitCruiser);

    // 29. Countdown Traffic Signal Poles (99秒超長倒數紅綠燈)
    const signalIntersections = [
      { z: -115, street: '南京西路', roadKey: 'crossN' },
      { z: 0, street: '中正大道', roadKey: 'crossC' },
      { z: 115, street: '和平西路', roadKey: 'crossS' }
    ];

    signalIntersections.forEach(sig => {
      const pole = this.factory.createTrafficSignalPole('忠孝大道', sig.street);
      pole.position.set(0, 0, sig.z);
      this.scene.add(pole);

      this.trafficSignals.push({
        mesh: pole,
        interZ: sig.z,
        roadKey: sig.roadKey,
        state: 'RED',
        timer: 35.0,
        jumpStartAwarded: false,
        redLightFined: false
      });
    });

    // 30. Tainan Dongmen Roundabout (台南東門圓環中央綠島)
    this.tainanRoundabout = this.factory.createTainanRoundaboutCenter();
    this.tainanRoundabout.position.set(0, 0, 0);
    this.tainanRoundabout.visible = false;
    this.scene.add(this.tainanRoundabout);

    // 31. Roadside Banquet (廟口路邊辦桌流水席)
    const banquet = this.factory.createRoadsideBanquet();
    banquet.position.set(3.4, 0, 48);
    this.scene.add(banquet);
    this.banquets.push({
      mesh: banquet,
      pos: new THREE.Vector3(3.4, 0, 48),
      crashAwarded: false,
      dodgeAwarded: false
    });

    // 32. Taiwan Railway Level Crossing & Express Train (台鐵平交道與自強號)
    this.railwayCrossing = this.factory.createRailwayCrossing();
    this.railwayCrossing.position.set(0, 0, -45);
    this.scene.add(this.railwayCrossing);

    this.expressTrain = this.factory.createExpressTrain();
    this.expressTrain.position.set(-90, 0, -45);
    this.expressTrain.visible = false;
    this.scene.add(this.expressTrain);

    // 33. Tow Truck Patrol (交通大隊黃黑違規拖吊車)
    const towConfigs = [
      { x: 2.2, z: 120, minZ: -280, maxZ: 280, speed: 10.5, dir: -1 },
      { x: 210, z: 50, minZ: -380, maxZ: 380, speed: 12.0, dir: -1 }
    ];
    towConfigs.forEach((cfg, idx) => {
      const truck = this.factory.createTowTruckVehicle();
      truck.position.set(cfg.x, 0, cfg.z);
      truck.rotation.y = cfg.dir < 0 ? Math.PI : 0;
      this.scene.add(truck);
      this.towTrucks.push({
        id: `tow_${idx}`,
        mesh: truck,
        pos: truck.position,
        laneX: cfg.x,
        speed: cfg.speed,
        dirZ: cfg.dir,
        minZ: cfg.minZ,
        maxZ: cfg.maxZ,
        strobeTimer: 0,
        strobeL: truck.getObjectByName('towStrobeL'),
        strobeR: truck.getObjectByName('towStrobeR'),
        slipstreamTimer: 0,
        slipstreamAwarded: false,
        cooldownTimer: 0
      });
    });

    // 34. Road Construction Flagger Dummy & Slalom Cones (工務段機械旗手人偶與交通錐陣)
    const czConfigs = [
      { x: 3.6, z: 160, rotY: 0 },
      { x: -210, z: -320, rotY: Math.PI }
    ];
    czConfigs.forEach((czc, idx) => {
      const cz = this.factory.createConstructionZone();
      cz.position.set(czc.x, 0, czc.z);
      cz.rotation.y = czc.rotY;
      this.scene.add(cz);
      this.constructionZones.push({
        id: `cz_${idx}`,
        mesh: cz,
        pos: cz.position,
        flaggerArm: cz.userData.flaggerArm,
        arrowLeds: cz.userData.arrowLeds || [],
        cones: cz.userData.cones || [],
        arrowTimer: 0,
        slalomPassed: new Set(),
        slalomAwarded: false
      });
    });

    // 35. Betel Nut Glass Kiosk & Frozen Water Cooler (雙子星檳榔旗艦透明落地霓虹玻璃屋)
    const glassConfigs = [
      { x: -7.5, z: -160, rotY: Math.PI / 2 },
      // On the west pavement of the x=-210 road, window to the kerb (it used to stand on the centre line).
      { x: -218.6, z: 180, rotY: Math.PI / 2 }
    ];
    glassConfigs.forEach((gc, idx) => {
      const kiosk = this.factory.createBetelNutGlassKiosk();
      kiosk.position.set(gc.x, 0, gc.z);
      kiosk.rotation.y = gc.rotY;
      this.scene.add(kiosk);
      this.glassBetelNutKiosks.push({
        id: `glass_kiosk_${idx}`,
        mesh: kiosk,
        pos: kiosk.position,
        neonFan: kiosk.getObjectByName('betelNutNeonFan'),
        cooler: kiosk.getObjectByName('frozenWaterCooler'),
        cooldownTimer: 0
      });
    });

    // 36. Taiwan Night Market Ginger Street Cats (夜市大橘貓)
    const catConfigs = [
      { x: -5.2, z: 28, rotY: Math.PI / 2 },
      { x: -206, z: 172, rotY: -Math.PI / 4 },
      { x: 204, z: -312, rotY: 0 }
    ];
    catConfigs.forEach((cfg, idx) => {
      const cat = this.factory.createStreetCat();
      cat.position.set(cfg.x, 0, cfg.z);
      cat.rotation.y = cfg.rotY;
      this.scene.add(cat);
      this.streetCats.push({
        id: `cat_${idx}`,
        mesh: cat,
        pos: cat.position,
        tail: cat.getObjectByName('catTail'),
        greetingAwarded: false,
        cooldown: 0
      });
    });

    // 37. Taiwanese Yellow Garbage Trucks (黃色垃圾壓縮車巡迴與少女的祈禱)
    const garbageConfigs = [
      { x: -65, z: 20, minZ: -360, maxZ: 360, speed: 6.8, dir: 1 },
      { x: 65, z: -120, minZ: -360, maxZ: 360, speed: 6.8, dir: -1 }
    ];
    garbageConfigs.forEach((cfg, idx) => {
      const truck = this.factory.createGarbageTruck();
      truck.position.set(cfg.x, 0, cfg.z);
      truck.rotation.y = cfg.dir < 0 ? Math.PI : 0;
      this.scene.add(truck);
      this.garbageTrucks.push({
        id: `garbage_${idx}`,
        mesh: truck,
        pos: truck.position,
        laneX: cfg.x,
        speed: cfg.speed,
        dirZ: cfg.dir,
        minZ: cfg.minZ,
        maxZ: cfg.maxZ,
        strobeTimer: 0,
        strobeL: truck.getObjectByName('garbageStrobeL'),
        strobeR: truck.getObjectByName('garbageStrobeR'),
        musicTimer: 0,
        chaseTimer: 0,
        chaseAwarded: false,
        honkWaved: false,
        cooldown: 0
      });
    });

    // 38. Dadaocheng Riverside Floodgate & Leap Ramp (大稻埕淡水河防汛水門與極限越堤跳台)
    const fgConfigs = [
      { x: -210, z: -115, rotY: 0 }
    ];
    fgConfigs.forEach((cfg, idx) => {
      const fg = this.factory.createRiversideFloodgate();
      fg.position.set(cfg.x, 0, cfg.z);
      fg.rotation.y = cfg.rotY;
      this.scene.add(fg);
      this.floodgates.push({
        id: `floodgate_${idx}`,
        mesh: fg,
        pos: fg.position,
        rotY: cfg.rotY,
        strobeTimer: 0,
        strobeL: fg.getObjectByName('floodStrobeL'),
        strobeR: fg.getObjectByName('floodStrobeR'),
        leapAwarded: false,
        cooldown: 0
      });
    });

    // 39. Temple Plaza Pigeon Flocks (廟埕廣場野鴿與群鴿驚飛物理)
    const pigeonConfigs = [
      { x: 218.3, z: 99, count: 8 },  // Songshan Ciyou Temple forecourt (pavement in front of the gate)
      { x: -210, z: -15, count: 7 }  // Dadaocheng Wharf plaza
    ];
    pigeonConfigs.forEach((cfg, idx) => {
      const flock = this.factory.createPigeonFlock(cfg.count);
      flock.position.set(cfg.x, 0, cfg.z);
      this.scene.add(flock);
      this.pigeonFlocks.push({
        id: `flock_${idx}`,
        mesh: flock,
        pos: flock.position,
        pigeons: flock.userData.pigeons || [],
        state: 'idle',
        scatterTimer: 0,
        comboAwarded: false,
        cooldown: 0
      });
    });

    // 40. Taiwan CPC Gas Station (台灣中油火炬直營加油站)
    const gasConfigs = [
      // A forecourt beside the x=125 road, long side along it (the canopy used to span the x=65 back street).
      { x: 138.8, z: -160, rotY: Math.PI / 2 }
    ];
    gasConfigs.forEach((cfg, idx) => {
      const station = this.factory.createGasStation();
      station.position.set(cfg.x, 0, cfg.z);
      station.rotation.y = cfg.rotY;
      this.scene.add(station);
      this.gasStations.push({
        id: `cpc_${idx}`,
        mesh: station,
        pos: station.position,
        clearHalf: [7, 7.5],
        cooldown: 0
      });
    });

    // 41. Taiwanese Ting-Zai-Jiao Arcade Corridors (老街騎樓迴廊柱列)
    // On the west pavement of the x=-65 back street, against the shophouses (it used to stand in the kerb lane).
    const arcadeConfigs = [
      { x: -72.52, z: 80, rotY: 0 },
      { x: -72.52, z: -80, rotY: 0 }
    ];
    arcadeConfigs.forEach((cfg, idx) => {
      const arcade = this.factory.createArcadeCorridor();
      arcade.position.set(cfg.x, 0, cfg.z);
      arcade.rotation.y = cfg.rotY;
      this.scene.add(arcade);
      this.arcadeCorridors.push({
        id: `arcade_${idx}`,
        mesh: arcade,
        pos: arcade.position,
        rotY: cfg.rotY,
        clearHalf: [2, 10],     // keep pavement dressing out of the whole corridor
        columns: arcade.userData.columns || [],
        slalomProgress: 0,
        comboAwarded: false,
        cooldown: 0
      });
    });

    // 42. Traditional Breakfast Shop "Yonghe Soy Milk King" (永和豆漿大王)
    const bfConfigs = [
      { x: -65, z: 240, rotY: Math.PI / 2 }
    ];
    bfConfigs.forEach((cfg, idx) => {
      const shop = this.factory.createBreakfastShop();
      shop.position.set(kerbsideX(cfg.x), 0, cfg.z);
      shop.rotation.y = cfg.rotY;
      this.scene.add(shop);
      this.breakfastShops.push({
        id: `breakfast_${idx}`,
        mesh: shop,
        pos: passingPoint(cfg),
        cooldown: 0
      });
    });

    // 43. Retro Night Market Pinball Machine Stall (夜市打彈珠遊戲攤)
    // At the east edge of the 8 m alley (x = 32), facing it, clear of the lane.
    const pbConfigs = [
      { x: 36.6, z: 80, rotY: -Math.PI / 2 }
    ];
    pbConfigs.forEach((cfg, idx) => {
      const pb = this.factory.createPinballStall();
      pb.position.set(cfg.x, 0, cfg.z);
      pb.rotation.y = cfg.rotY;
      this.scene.add(pb);
      this.pinballStalls.push({
        id: `pinball_${idx}`,
        mesh: pb,
        pos: pb.position,
        lightBar: pb.getObjectByName('pinballLightBar'),
        cooldown: 0
      });
    });

    // 44. Fresh Fruit Stall & Watermelon Mountain Bumper (青果行與大西瓜緩衝山)
    const fruitConfigs = [
      { x: 65, z: -60, rotY: -Math.PI / 2 }
    ];
    fruitConfigs.forEach((cfg, idx) => {
      const fs = this.factory.createFruitStall();
      fs.position.set(kerbsideX(cfg.x), 0, cfg.z);
      fs.rotation.y = cfg.rotY;
      this.scene.add(fs);
      this.fruitStalls.push({
        id: `fruit_${idx}`,
        mesh: fs,
        pos: fs.position,
        rotY: cfg.rotY,
        bumper: fs.userData.watermelonBumper,
        cooldown: 0
      });
    });

    // 45. Traditional Taiwanese Barber Shop (傳統男子理髮與旋轉三色燈柱)
    const barberConfigs = [
      { x: -65, z: 160, rotY: Math.PI / 2 }
    ];
    barberConfigs.forEach((cfg, idx) => {
      const shop = this.factory.createBarberShop();
      shop.position.set(kerbsideX(cfg.x), 0, cfg.z);
      shop.rotation.y = cfg.rotY;
      this.scene.add(shop);
      this.barberShops.push({
        id: `barber_${idx}`,
        mesh: shop,
        pos: passingPoint(cfg),
        pole: shop.userData.barberPole,
        cooldown: 0
      });
    });

    // 46. Street Corner Earth God Shrine (街角福德正神土地公廟與金爐)
    const shrineConfigs = [
      // On the east pavement of the x=210 road, facing it (it used to stand on the centre line).
      { x: 218.8, z: -177.4, rotY: -Math.PI / 2 }
    ];
    shrineConfigs.forEach((cfg, idx) => {
      const shrine = this.factory.createEarthGodShrine();
      shrine.position.set(cfg.x, 0, cfg.z);
      shrine.rotation.y = cfg.rotY;
      this.scene.add(shrine);
      this.earthGodShrines.push({
        id: `shrine_${idx}`,
        mesh: shrine,
        pos: shrine.position,
        cooldown: 0
      });
    });

    // 47. Uncle Sausage's Charcoal Grill Cart & Raw Garlic (香腸伯炭烤香腸與生大蒜發財車)
    const sausageConfigs = [
      // On the west kerb of the 14 m road, facing the traffic (it used to stand on the centre line).
      { x: -216.2, z: 50, rotY: Math.PI / 2 }
    ];
    sausageConfigs.forEach((cfg, idx) => {
      const cart = this.factory.createSausageCart();
      cart.position.set(cfg.x, 0, cfg.z);
      cart.rotation.y = cfg.rotY;
      this.scene.add(cart);
      this.sausageCarts.push({
        id: `sausage_${idx}`,
        mesh: cart,
        pos: cart.position,
        cooldown: 0
      });
    });

    // 48. Traditional Taiwanese Scooter Repair & Emission Test Station (傳統機車行與排氣定檢站)
    const repairConfigs = [
      // Behind the north pavement of the z=-115 street, facing it; the rider triggers it from the near lane.
      { x: -160, z: -123.5, rotY: 0, pass: -118.2 }
    ];
    repairConfigs.forEach((cfg, idx) => {
      const shop = this.factory.createScooterRepairShop();
      shop.position.set(cfg.x, 0, cfg.z);
      shop.rotation.y = cfg.rotY;
      this.scene.add(shop);
      this.scooterRepairShops.push({
        id: `repair_${idx}`,
        mesh: shop,
        pos: new THREE.Vector3(cfg.x, 0, cfg.pass),
        cooldown: 0
      });
    });

    // 49. Traditional Herbal Tea & Grass Jelly Shop (萬華青草巷百年老字號草藥茶鋪)
    const herbalConfigs = [
      // South of the ring-road junction (z=230 put it in the middle of that junction).
      { x: 65, z: 262, rotY: -Math.PI / 2 }
    ];
    herbalConfigs.forEach((cfg, idx) => {
      const shop = this.factory.createHerbalTeaShop();
      shop.position.set(kerbsideX(cfg.x), 0, cfg.z);
      shop.rotation.y = cfg.rotY;
      this.scene.add(shop);
      this.herbalTeaShops.push({
        id: `herbal_${idx}`,
        mesh: shop,
        pos: passingPoint(cfg),
        cooldown: 0
      });
    });

    // 50. Scooter Waterfall Raincoat Street Peddler (暴雨機車族救星 雨衣阿姨活動小攤車)
    const raincoatConfigs = [
      { x: -25, z: -350, rotY: 0 }
    ];
    raincoatConfigs.forEach((cfg, idx) => {
      const stall = this.factory.createRaincoatVendor();
      stall.position.set(cfg.x, 0, cfg.z);
      stall.rotation.y = cfg.rotY;
      this.scene.add(stall);
      this.raincoatVendors.push({
        id: `raincoat_${idx}`,
        mesh: stall,
        pos: stall.position,
        cooldown: 0
      });
    });

    // 51. Chunghwa Post Green Delivery Scooter Patrol (中華郵政野狼綠色郵務車巡迴)
    const postalConfigs = [
      { x: 35, z: -120, dirZ: 1, minZ: -320, maxZ: 280, speed: 11.5 }
    ];
    postalConfigs.forEach((cfg, idx) => {
      const scooter = this.factory.createChunghwaPostScooter();
      scooter.position.set(cfg.x, 0, cfg.z);
      this.scene.add(scooter);
      this.postalScooters.push({
        id: `postal_${idx}`,
        mesh: scooter,
        pos: scooter.position,
        dirZ: cfg.dirZ,
        minZ: cfg.minZ,
        maxZ: cfg.maxZ,
        speed: cfg.speed,
        cooldown: 0
      });
    });

    // 52. Taiwan Wedding Procession Lead Car (台灣迎娶禮車車隊與車頭彩帶)
    const weddingConfigs = [
      { x: -75, z: 200, dirZ: -1, minZ: -180, maxZ: 360, speed: 8.0 }
    ];
    weddingConfigs.forEach((cfg, idx) => {
      const car = this.factory.createWeddingCar();
      car.position.set(cfg.x, 0, cfg.z);
      car.rotation.y = Math.PI;
      this.scene.add(car);
      this.weddingCars.push({
        id: `wedding_${idx}`,
        mesh: car,
        pos: car.position,
        dirZ: cfg.dirZ,
        minZ: cfg.minZ,
        maxZ: cfg.maxZ,
        speed: cfg.speed,
        blinkTimer: 0,
        cooldown: 0
      });
    });

    // 53. Taipower High-Altitude Bucket Maintenance Truck (台電高空昇降作業車與絕緣吊桶)
    const taipowerConfigs = [
      { x: 140, z: -50, rotY: 0 }
    ];
    taipowerConfigs.forEach((cfg, idx) => {
      const truck = this.factory.createTaipowerBucketTruck();
      truck.position.set(cfg.x, 0, cfg.z);
      truck.rotation.y = cfg.rotY;
      this.scene.add(truck);
      this.taipowerBucketTrucks.push({
        id: `taipower_${idx}`,
        mesh: truck,
        pos: truck.position,
        rotY: cfg.rotY,
        strobe: truck.userData.strobe,
        cooldown: 0
      });
    });

    // 54. Taipei Metro MRT Elevated Viaduct & Commuter Train Flyby (台北捷運高架橋與電聯車穿梭)
    const mrtConfigs = [
      // The line runs the length of the z=-230 boulevard, over its north pavement: the piers stand
      // on the pavement and the deck clears the lamps, wires and trees below it.
      { x: 0, z: -238.6, rotY: 0 }
    ];
    mrtConfigs.forEach((cfg, idx) => {
      const viaduct = this.factory.createMrtViaductSystem();
      viaduct.position.set(cfg.x, 0, cfg.z);
      viaduct.rotation.y = cfg.rotY;
      this.scene.add(viaduct);
      this.mrtViaducts.push({
        id: `mrt_${idx}`,
        mesh: viaduct,
        pos: viaduct.position,
        train: viaduct.userData.mrtTrain,
        trackEnd: viaduct.userData.trackEnd || 60,
        trainDir: 1,
        cooldown: 0
      });
    });

    // 55. Night Market Stone-Roasted BBQ Corn Stall (夜市石頭碳烤珍珠玉米攤與沙茶醬刷)
    const cornConfigs = [
      { x: 175, z: 120, rotY: -Math.PI / 2 }
    ];
    cornConfigs.forEach((cfg, idx) => {
      const stall = this.factory.createBbqCornStall();
      stall.position.set(cfg.x, 0, cfg.z);
      stall.rotation.y = cfg.rotY;
      this.scene.add(stall);
      this.bbqCornStalls.push({
        id: `corn_${idx}`,
        mesh: stall,
        pos: stall.position,
        rotisserie: stall.userData.cornRotisserie,
        cooldown: 0
      });
    });

    // 56. Traditional Sugarcane Juice Cart with Dual Gear Press (現榨白玉甘蔗原汁雙鋼輪攤車)
    const caneConfigs = [
      // On the east kerb of the x=-125 road (the old spot was inside a building).
      { x: -119.8, z: -40, rotY: -Math.PI / 2 }
    ];
    caneConfigs.forEach((cfg, idx) => {
      const cart = this.factory.createSugarCaneCart();
      cart.position.set(cfg.x, 0, cfg.z);
      cart.rotation.y = cfg.rotY;
      this.scene.add(cart);
      this.sugarCaneCarts.push({
        id: `cane_${idx}`,
        mesh: cart,
        pos: cart.position,
        gears: cart.userData.caneGears,
        cooldown: 0
      });
    });

    // 57. Tamsui Lover's Bridge (淡水漁人碼頭情人橋)
    let tamsuiMesh = this.scene.getObjectByName('tamsuiLoversBridge');
    if (!tamsuiMesh && this.factory.createTamsuiLoversBridge) {
      tamsuiMesh = this.factory.createTamsuiLoversBridge();
      tamsuiMesh.position.set(-180, 0, -540);
      this.scene.add(tamsuiMesh);
    }
    if (tamsuiMesh) {
      this.tamsuiBridges.push({
        id: 'tamsui_0',
        mesh: tamsuiMesh,
        pos: tamsuiMesh.position,
        beacon: tamsuiMesh.userData?.beaconLight,
        cooldown: 0
      });
    }

    // 58. Shilin Night Market Grand Neon Archway & Chicken Stall (士林觀光夜市牌樓與豪大大雞排攤)
    let shilinMesh = this.scene.getObjectByName('shilinNightMarketArchway');
    if (!shilinMesh && this.factory.createShilinNightMarketArchway) {
      shilinMesh = this.factory.createShilinNightMarketArchway();
      shilinMesh.position.set(80, 0, -480);
      shilinMesh.rotation.y = Math.PI / 2;   // spans the street, as ExplorationWorld places it
      this.scene.add(shilinMesh);
    }
    if (shilinMesh) {
      this.shilinArchways.push({
        id: 'shilin_0',
        mesh: shilinMesh,
        pos: shilinMesh.position,
        chickenStall: shilinMesh.userData?.chickenStall,
        cutletRack: shilinMesh.userData?.chickenStall?.userData?.cutletRack,
        clearHalf: [4.5, 9.6],   // both columns and the cart: nothing is planted round them
        cooldown: 0
      });
    }

    // 59. Maokong Gondola Teahouse (木柵貓空觀景茶坊與高空纜車)
    let maokongMesh = this.scene.getObjectByName('maokongGondolaTeaHouse');
    if (!maokongMesh && this.factory.createMaokongGondolaTeaHouse) {
      maokongMesh = this.factory.createMaokongGondolaTeaHouse();
      maokongMesh.position.set(-120, 0, 556);
      maokongMesh.rotation.y = Math.PI;
      this.scene.add(maokongMesh);
    }
    if (maokongMesh) {
      this.maokongTeaHouses.push({
        id: 'maokong_0',
        mesh: maokongMesh,
        // The bonus is still earned on the road at the landmark point; the tea house stands beside it.
        pos: new THREE.Vector3(-120, 0, 540),
        clearHalf: [0, 0],
        cabin1: maokongMesh.userData?.cabin1,
        cabin2: maokongMesh.userData?.cabin2,
        cooldown: 0
      });
    }

    // 60. Sanchong Floodway Bridge Flea Market (重新橋觀光跳蚤市場)
    let sanchongMesh = this.scene.getObjectByName('sanchongFloodwayBridgeMarket');
    if (!sanchongMesh && this.factory.createSanchongFloodwayBridgeMarket) {
      sanchongMesh = this.factory.createSanchongFloodwayBridgeMarket();
      sanchongMesh.position.set(-324, 0, -120);
      sanchongMesh.rotation.y = Math.PI / 2;
      this.scene.add(sanchongMesh);
    }
    if (sanchongMesh) {
      this.sanchongMarkets.push({
        id: 'sanchong_0',
        mesh: sanchongMesh,
        // The bonus is still earned on the road at the landmark point; the market stands beside it.
        pos: new THREE.Vector3(-310, 0, -120),
        clearHalf: [0, 0],
        bike: sanchongMesh.userData?.vintageBike,
        cooldown: 0
      });
    }

    // 61. Taipei Music Center (台北流行音樂中心)
    let tmcMesh = this.scene.getObjectByName('taipeiMusicCenter');
    if (!tmcMesh && this.factory.createTaipeiMusicCenter) {
      tmcMesh = this.factory.createTaipeiMusicCenter();
      tmcMesh.position.set(336, 0, 60);
      tmcMesh.rotation.y = -Math.PI / 2;
      this.scene.add(tmcMesh);
    }
    if (tmcMesh) {
      this.musicCenters.push({
        id: 'tmc_0',
        mesh: tmcMesh,
        // The bonus is still earned on the road at the landmark point; the hall stands beside it.
        pos: new THREE.Vector3(310, 0, 60),
        clearHalf: [0, 0],
        bars: tmcMesh.userData?.equalizerBars,
        cooldown: 0
      });
    }

    // 62. Taipei Zoo Plaza (台北市立動物園廣場與台灣黑熊巨像)
    let zooMesh = this.scene.getObjectByName('taipeiZooPlaza');
    if (!zooMesh && this.factory.createTaipeiZooPlaza) {
      zooMesh = this.factory.createTaipeiZooPlaza();
      zooMesh.position.set(120, 0, 553.5);
      zooMesh.rotation.y = Math.PI;
      this.scene.add(zooMesh);
    }
    if (zooMesh) {
      this.zooPlazas.push({
        id: 'zoo_0',
        mesh: zooMesh,
        // The bonus is still earned on the road at the landmark point; the plaza stands beside it.
        pos: new THREE.Vector3(120, 0, 540),
        clearHalf: [0, 0],
        bear: zooMesh.userData?.formosanBear,
        train: zooMesh.userData?.zooTrain,
        cooldown: 0
      });
    }

    // 63. Erchong Floodway Park (新北大都會親水公園與彩虹跳台)
    let parkMesh = this.scene.getObjectByName('erchongFloodwayPark');
    if (!parkMesh && this.factory.createErchongFloodwayPark) {
      parkMesh = this.factory.createErchongFloodwayPark();
      parkMesh.position.set(-310, 0, 200);
      this.scene.add(parkMesh);
    }
    if (parkMesh) {
      this.floodwayParks.push({
        id: 'park_0',
        mesh: parkMesh,
        pos: parkMesh.position,
        ramp: parkMesh.userData?.rainbowRamp,
        duck: parkMesh.userData?.rubberDuck,
        turbine: parkMesh.userData?.windTurbine,
        cooldown: 0
      });
    }

    // 64. Nangang Software Park (南港軟體經貿園區與自動配送機器人)
    let nangangMesh = this.scene.getObjectByName('nangangSoftwarePark');
    if (!nangangMesh && this.factory.createNangangSoftwarePark) {
      nangangMesh = this.factory.createNangangSoftwarePark();
      nangangMesh.position.set(326.5, 0, -200);
      nangangMesh.rotation.y = -Math.PI / 2;
      this.scene.add(nangangMesh);
    }
    if (nangangMesh) {
      this.softwareParks.push({
        id: 'nangang_0',
        mesh: nangangMesh,
        // The bonus is still earned on the road at the landmark point; the towers stand beside it.
        pos: new THREE.Vector3(310, 0, -200),
        clearHalf: [0, 0],
        drone: nangangMesh.userData?.deliveryDrone,
        lidar: nangangMesh.userData?.lidarPuck,
        cooldown: 0
      });
    }

    // 65. Taiwanese Double-Decker Tour Buses (台灣豪華遊覽車 / 巨型野雞車)
    const tourBusConfigs = [
      { x: -300, z: -540, dirX: 1, minX: -340, maxX: 340, speed: 14.0, rotY: Math.PI / 2 },
      { x: -310, z: -400, dirZ: 1, minZ: -540, maxZ: 540, speed: 13.5, rotY: 0 }
    ];
    tourBusConfigs.forEach((cfg, idx) => {
      if (this.factory.createTourBus) {
        const bus = this.factory.createTourBus();
        bus.position.set(cfg.x, 0, cfg.z);
        bus.rotation.y = cfg.rotY;
        this.scene.add(bus);
        this.tourBuses.push({
          id: `bus_${idx}`,
          mesh: bus,
          pos: bus.position,
          dirX: cfg.dirX || 0,
          dirZ: cfg.dirZ || 0,
          minX: cfg.minX,
          maxX: cfg.maxX,
          minZ: cfg.minZ,
          maxZ: cfg.maxZ,
          speed: cfg.speed,
          wheels: bus.userData?.wheels || [],
          draftTimer: 0,
          cooldown: 0
        });
      }
    });

    // 66. Mobile Fa-Cai Food Trucks (行動發財車・古早味土窯雞)
    const faCaiConfigs = [
      { x: -240, z: -535, rotY: Math.PI / 2 },
      { x: -60, z: 535, rotY: -Math.PI / 2 }
    ];
    faCaiConfigs.forEach((cfg, idx) => {
      if (this.factory.createFaCaiTruck) {
        const truck = this.factory.createFaCaiTruck();
        truck.position.set(cfg.x, 0, cfg.z);
        truck.rotation.y = cfg.rotY;
        this.scene.add(truck);
        this.faCaiTrucks.push({
          id: `facai_${idx}`,
          mesh: truck,
          pos: truck.position,
          steamer: truck.userData?.steamerPot,
          megaphone: truck.userData?.megaphone,
          cooldown: 0
        });
      }
    });

    // 67. Guan Jiang Shou Temple Fair Divine Guardians (官將首出巡護法隊)
    if (this.factory.createGuanJiangShouEnsemble) {
      const ens = this.factory.createGuanJiangShouEnsemble();
      ens.position.set(-160, 0, 15);
      ens.rotation.y = Math.PI;   // face the cross street to the north, not the empty lot
      this.scene.add(ens);
      this.guanJiangShous.push({
        id: 'guanjiang_0',
        mesh: ens,
        pos: ens.position,
        trident: ens.userData?.trident,
        featherFan: ens.userData?.featherFan,
        cooldown: 0
      });
    }

    // 68. Taiwan High-Speed Rail 700T Viaduct & Bullet Train (台灣高鐵高架橋與700T子彈列車)
    if (this.factory.createThsrViaductSystem) {
      const viaduct = this.factory.createThsrViaductSystem();
      // A full line across the south edge of the city, in its own corridor behind the last street.
      viaduct.position.set(0, 0, 573);
      this.scene.add(viaduct);
      const wrapX = viaduct.userData?.wrapX || 360;
      this.thsrViaducts.push({
        id: 'thsr_0',
        mesh: viaduct,
        pos: viaduct.position,
        train: viaduct.userData?.thsrTrain,
        trainDir: 1,
        trainSpeed: 45.0,
        minX: -wrapX,
        maxX: wrapX,
        cooldown: 0
      });
    }

    // 69. YouBike 2.0 Smart Bicycle Rental Stations (YouBike 2.0 微笑單車站)
    const youbikeConfigs = [
      // The station stands at the kerb (x, z); the bonus is collected on the road beside it (at), from either direction.
      { x: -6.4, z: -255, rotY: Math.PI / 2, at: [0, -255] },
      { x: -201.5, z: 20, rotY: -Math.PI / 2, at: [-210, 20] },
      { x: 301.5, z: -180, rotY: Math.PI / 2, at: [310, -180] }
    ];
    youbikeConfigs.forEach((cfg, idx) => {
      if (this.factory.createYoubikeStation) {
        const station = this.factory.createYoubikeStation();
        station.position.set(cfg.x, 0, cfg.z);
        station.rotation.y = cfg.rotY;
        this.scene.add(station);
        this.youbikeStations.push({
          id: `youbike_${idx}`,
          mesh: station,
          pos: new THREE.Vector3(cfg.at[0], 0, cfg.at[1]),
          clearHalf: [1.6, 5.4],
          bikes: station.userData?.bikes || [],
          cooldown: 0
        });
      }
    });

    // 70. 24-Hour Neon Claw Machine Arcade (24H 無人夾娃娃機旗艦店)
    if (this.factory.createClawMachineArcade) {
      const arcade = this.factory.createClawMachineArcade();
      // On the east side of the x = 65 street, facing the road like its neighbours.
      arcade.position.set(kerbsideX(65), 0, -140);
      arcade.rotation.y = -Math.PI / 2;
      this.scene.add(arcade);
      this.clawArcades.push({
        id: 'claw_0',
        mesh: arcade,
        pos: passingPoint({ x: 65, z: -140 }),
        machines: arcade.userData?.machines || [],
        cooldown: 0
      });
    }

    // 71. Taiwan Freeway / Expressway eTag Electronic Toll Collection Gantries (eTag 高速公路電子收費門架)
    const etagConfigs = [
      { x: 0, z: -460, rotY: 0 },
      { x: 200, z: 480, rotY: Math.PI / 2 }
    ];
    etagConfigs.forEach((cfg, idx) => {
      if (this.factory.createEtagGantry) {
        const gantry = this.factory.createEtagGantry();
        gantry.position.set(cfg.x, 0, cfg.z);
        gantry.rotation.y = cfg.rotY;
        this.scene.add(gantry);
        this.etagGantries.push({
          id: `etag_${idx}`,
          mesh: gantry,
          pos: gantry.position,
          rotY: cfg.rotY,
          laser: gantry.userData?.laserScanner,
          cooldown: 0
        });
      }
    });

    // 72. Traditional Southern Lion Dance Troupe & Plum Blossom Stepping Poles (祥獅獻瑞・醒獅團高樁採青與大堂鼓)
    if (this.factory.createLionDanceTroupe) {
      const troupe = this.factory.createLionDanceTroupe();
      troupe.position.set(185, 0, 130);
      troupe.rotation.y = Math.PI;   // audience side toward the street to the north
      this.scene.add(troupe);
      this.lionDanceTroupes.push({
        id: 'lion_0',
        mesh: troupe,
        pos: troupe.position,
        lionDancer: troupe.userData?.lionDancer,
        drum: troupe.userData?.drum,
        gong: troupe.userData?.gong,
        cooldown: 0
      });
    }

    // 73. Taiwanese Night Market Classic Ring Toss Grand Arena (夜市經典九層套圈圈酒瓶特獎陣)
    const ringTossConfigs = [
      // Both pitches hug the east kerb and face the road (the first used to block the whole back street).
      { x: 69.6, z: -460, rotY: -Math.PI / 2 },
      { x: 215.7, z: -320, rotY: -Math.PI / 2 }
    ];
    ringTossConfigs.forEach((cfg, idx) => {
      if (this.factory.createRingTossStall) {
        const stall = this.factory.createRingTossStall();
        stall.position.set(cfg.x, 0, cfg.z);
        stall.rotation.y = cfg.rotY;
        this.scene.add(stall);
        this.ringTossStalls.push({
          id: `ringtoss_${idx}`,
          mesh: stall,
          pos: stall.position,
          grandPrize: stall.userData?.grandPrize,
          bottles: stall.userData?.bottles || [],
          cooldown: 0
        });
      }
    });

    // 74. Classic Taiwanese Ba-Pu Ice Cream Tricycle (古早味叭噗三輪冰淇淋車與十八啦彈珠台)
    const bapuConfigs = [
      { x: -170, z: -40, rotY: Math.PI / 2 },
      { x: 100, z: 480, rotY: -Math.PI / 2 }
    ];
    bapuConfigs.forEach((cfg, idx) => {
      if (this.factory.createBapuTricycle) {
        const trike = this.factory.createBapuTricycle();
        trike.position.set(cfg.x, 0, cfg.z);
        trike.rotation.y = cfg.rotY;
        this.scene.add(trike);
        this.bapuTricycles.push({
          id: `bapu_${idx}`,
          mesh: trike,
          pos: trike.position,
          horn: trike.userData?.horn,
          diceBox: trike.userData?.diceBox,
          cooldown: 0
        });
      }
    });

    // 75. Heavy-Duty Concrete Mixer Trucks (台灣預拌混凝土車 / 旋轉攪拌桶工程卡車)
    const mixerConfigs = [
      { x: 310, z: -100, dirZ: 1, minZ: -380, maxZ: 380, speed: 11.5, rotY: 0 },
      { x: -310, z: 100, dirZ: -1, minZ: -380, maxZ: 380, speed: 11.5, rotY: Math.PI }
    ];
    mixerConfigs.forEach((cfg, idx) => {
      if (this.factory.createConcreteMixerTruck) {
        const truck = this.factory.createConcreteMixerTruck();
        truck.position.set(cfg.x, 0, cfg.z);
        truck.rotation.y = cfg.rotY;
        this.scene.add(truck);
        this.cementMixers.push({
          id: `mixer_${idx}`,
          mesh: truck,
          pos: truck.position,
          drum: truck.userData?.mixerDrum,
          wheels: truck.userData?.wheels || [],
          dirZ: cfg.dirZ,
          minZ: cfg.minZ,
          maxZ: cfg.maxZ,
          speed: cfg.speed,
          draftTimer: 0,
          cooldown: 0
        });
      }
    });

    // 76. Taiwan Traditional Wheel Cake Pushcart (萬丹紅豆餅 / 車輪餅雙旋轉銅烤盤攤車)
    const wheelCakeConfigs = [
      // Each cart stands on the pavement facing its road; the bonus is collected from the lane beside it (at).
      { x: -72.6, z: -100, rotY: Math.PI / 2, at: [-68.2, -100] },
      { x: 72.6, z: -450, rotY: -Math.PI / 2, at: [68.2, -450] }
    ];
    wheelCakeConfigs.forEach((cfg, idx) => {
      if (this.factory.createWheelCakeCart) {
        const cart = this.factory.createWheelCakeCart();
        cart.position.set(cfg.x, 0, cfg.z);
        cart.rotation.y = cfg.rotY;
        this.scene.add(cart);
        this.wheelCakeCarts.push({
          id: `wheelcake_${idx}`,
          mesh: cart,
          pos: new THREE.Vector3(cfg.at[0], 0, cfg.at[1]),
          griddleLeft: cart.userData?.griddleLeft,
          griddleRight: cart.userData?.griddleRight,
          cooldown: 0
        });
      }
    });
  }

  createDropletMesh(x, y, z) {
    const geo = new THREE.SphereGeometry(0.06, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color: 0x81d4fa, transparent: true, opacity: 0.8 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    return mesh;
  }

  update(dt, playerController, countyId = null, hookTurnBoxes = []) {
    const playerPos = playerController.position;
    const playerSpeed = playerController.getSpeedKmH();
    this.player = playerController;
    this.tryStartPursuit();

    // 1. Update Alphard hazard doors & collision
    this.alphards.forEach(car => {
      // Flashing Hazard lights (雙黃燈閃爍)
      if (car.hazardLights) {
        const isBlinkOn = (Date.now() % 600) < 300;
        car.hazardLights.visible = isBlinkOn;
      }

      const dist = car.pos.distanceTo(playerPos);

      // Trigger door swing when player approaches within 13m
      if (!car.triggered && dist < 14) {
        // Player is coming from behind the van
        const toPlayer = playerPos.clone().sub(car.pos);
        if (toPlayer.z * Math.cos(car.rot) < 0 || dist < 10) {
          car.triggered = true;
          car.targetAngle = THREE.MathUtils.degToRad(75); // Swing out wide!
          this.sound?.playDoorOpen();
        }
      }

      // Animate door swing
      if (car.doorPivot) {
        car.doorAngle = THREE.MathUtils.lerp(car.doorAngle, car.targetAngle, dt * 14);
        car.doorPivot.rotation.y = car.doorAngle;
      }

      // Collision check with door or car body
      if (dist < 3.2) {
        // Compute door collision tip
        const doorTipWorld = new THREE.Vector3(-1.8, 0.95, -0.2)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), car.rot + car.doorAngle)
          .add(car.pos);

        const distToDoor = doorTipWorld.distanceTo(playerPos);

        if (car.doorAngle > 0.4 && distToDoor < 1.1) {
          // Slammed right into the open door!
          playerController.triggerCrash(15);
        } else if (dist < 1.45) {
          // Direct hit on car body
          playerController.triggerCrash(10);
        } else if (dist < 1.82 && playerSpeed > 12 && !playerController.isCrashed) {
          // Glancing side-scrape: push laterally and spark instead of full stop
          const pushDir = Math.sign(playerPos.x - car.pos.x) || 1;
          playerController.position.x += pushDir * (1.84 - dist);
          playerController.speed *= 0.85;
          playerController.emitGutterSparks?.(playerPos);
          this.sound?.playWallScrape?.();
        }
      }

      // Check for Close-Call Door Dodge Combo + Slipstream Boost
      if (car.triggered && !car.dodgeAwarded && dist < 2.6 && playerSpeed > 25 && !playerController.isCrashed) {
        car.dodgeAwarded = true;
        playerController.triggerSlipstreamBoost?.(1.3);
        this.triggerCombo('神之側身！車門極限閃避＋尾流推進', 1000);
      }
    });

    // 2. Update Market Grandma (三寶阿嬤 50cc 買菜車)
    this.grandmas.forEach(g => {
      // Blinker always flashes right
      g.blinkerTimer += dt;
      if (g.blinker) {
        g.blinker.visible = Math.floor(g.blinkerTimer * 5) % 2 === 0;
      }

      const dist = g.mesh.position.distanceTo(playerPos);

      // When player approaches within 18m, sudden sharp left cut! (鬼切左轉)
      if (!g.cutLeft && dist < 18) {
        g.cutLeft = true;
        this.sound?.speak('少年欸！借過啦！我要左轉！');
      }

      if (g.rail) {
        // Real streets: she follows her lane and swerves left across it, then drifts back.
        g.cut = THREE.MathUtils.lerp(g.cut || 0, g.cutLeft ? 3.2 : 0, dt * (g.cutLeft ? 2.0 : 0.8));
        const heading = this.rideAlong(g, g.mesh.position, g.speed * dt, { base: 0, offset: g.cut });
        g.mesh.rotation.y = heading + (g.cutLeft && g.cut < 2.8 ? 0.55 : 0);
      } else {
      if (g.cutLeft) {
        // Turn sharply left while right blinker is blinking!
        g.mesh.rotation.y = THREE.MathUtils.lerp(g.mesh.rotation.y, Math.PI * 0.45, dt * 2.0);
      } else {
        g.mesh.rotation.y = 0;
      }

      // Move forward in current heading
      const forward = new THREE.Vector3(Math.sin(g.mesh.rotation.y), 0, Math.cos(g.mesh.rotation.y));
      g.mesh.position.addScaledVector(forward, g.speed * dt);
      if (g.mesh.position.z > 175) g.mesh.position.z = -175;
      }

      // Collision with player
      if (dist < 1.35) {
        playerController.triggerCrash(10);
        this.sound?.speak('撞到阿嬤啦！賠慘了！');
      }

      // Close call dodge combo
      if (g.cutLeft && !g.dodgeAwarded && dist < 2.4 && playerSpeed > 22 && !playerController.isCrashed) {
        g.dodgeAwarded = true;
        this.triggerCombo('【神之閃避三寶阿嬤鬼切！】', 900);
        this.sound?.speak('好險！神之反應閃過阿嬤！');
      }

      if (dist > 35) {
        g.cutLeft = false;
        g.dodgeAwarded = false;
      }
    });

    // 3. Update Stray Black Dog (台灣小黑狗)
    this.dogs.forEach(d => {
      const dist = d.mesh.position.distanceTo(playerPos);

      // Wag tail
      if (d.tail) {
        d.tail.rotation.z = Math.sin(Date.now() * 0.02) * 0.4;
      }

      if (d.state === 'idle') {
        if (dist < 12 && playerSpeed > 15) {
          d.state = 'chasing';
          d.timer = 0;
          if (this.sound?.playAt) this.sound.playAt(d.mesh.position, 'playDogBark');
          else this.sound?.playDogBark();
        }
      } else if (d.state === 'chasing') {
        d.timer += dt;

        // Run towards player's rear tire
        const toPlayer = playerPos.clone().sub(d.mesh.position);
        toPlayer.y = 0;
        toPlayer.normalize();

        d.mesh.position.addScaledVector(toPlayer, 7.5 * dt); // Dog sprint ~27 km/h
        d.mesh.lookAt(playerPos.x, d.mesh.position.y, playerPos.z);

        // Periodically bark
        if (Math.random() < 0.03) {
          if (this.sound?.playAt) this.sound.playAt(d.mesh.position, 'playDogBark');
          else this.sound?.playDogBark();
        }

        // If player honks horn, dog gets scared and retreats!
        if (playerController.keys['h'] || playerController.hornPressed) {
          d.state = 'retreating';
          this.triggerCombo('喇叭逼退惡犬！', 400);
        }

        if (d.timer > 4.5 || dist > 25) {
          d.state = 'retreating';
        }
      } else if (d.state === 'retreating') {
        const toHome = d.basePos.clone().sub(d.mesh.position);
        if (toHome.length() > 0.5) {
          toHome.normalize();
          d.mesh.position.addScaledVector(toHome, 5.0 * dt);
          d.mesh.lookAt(d.basePos.x, d.mesh.position.y, d.basePos.z);
        } else {
          d.state = 'idle';
        }
      }
    });

    // 4. Update AC Water Droplets
    this.droplets.forEach(drop => {
      drop.y -= 9.8 * dt * 1.5;
      if (drop.y < 0) {
        drop.y = 7.5; // Reset to AC unit height
      }
      drop.mesh.position.y = drop.y;

      // Check hit on player helmet/visor
      const dropPos2D = new THREE.Vector2(drop.x, drop.z);
      const playerPos2D = new THREE.Vector2(playerPos.x, playerPos.z);
      if (dropPos2D.distanceTo(playerPos2D) < 0.9 && drop.y < 1.6 && drop.y > 0.8) {
        if (this.onWaterDropHit) this.onWaterDropHit();
        this.sound?.playTone(900, 0.05, 'sine', 0.15);
      }
    });

    // 5. Check Taxis & Blue Trucks static collision & Lane-Splitting Slipstream
    const staticVehicles = [...this.taxis, ...this.trucks];
    staticVehicles.forEach(veh => {
      const dist = veh.pos.distanceTo(playerPos);
      const isTaxi = this.taxis.some(t => t.mesh === veh.mesh);

      // Interactive Taxi Horn Battle & Passenger Banter (小黃運將開譙與乘客對話)
      if (isTaxi) {
        const isHonking = Boolean(playerController.keys['h'] || playerController.hornPressed);
        if (dist < 6.5 && isHonking && !veh.honkGreeted) {
          veh.honkGreeted = true;
          this.sound?.speak('叭啥啦！少年欸趕投胎喔？！');
          this.triggerCombo('【小黃運將怒按喇叭開譙】按啥叭！', 400);
          const tH = setTimeout(() => { veh.honkGreeted = false; }, 8000);
          tH?.unref?.();
        } else if (dist < 3.8 && Math.abs(playerSpeed) > 15 && !veh.passengerSpoke) {
          veh.passengerSpoke = true;
          this.sound?.speak('後座乘客：司機大哥開快點，高鐵要跑了啦！');
          this.triggerCombo('【後座乘客趕高鐵】運將油門踩到底！', 350);
          const tP = setTimeout(() => { veh.passengerSpoke = false; }, 12000);
          tP?.unref?.();
        }
      }

      if (dist < 1.45) {
        playerController.triggerCrash(10);
      } else if (dist < 1.82 && playerSpeed > 12 && !playerController.isCrashed) {
        // Glancing side-scrape: deflect laterally with sparks instead of hard crash
        const pushDir = Math.sign(playerPos.x - veh.pos.x) || 1;
        playerController.position.x += pushDir * (1.84 - dist);
        playerController.speed *= 0.85;
        playerController.emitGutterSparks?.(playerPos);
        this.sound?.playWallScrape?.();
      } else if (dist < 3.2 && playerSpeed > 32 && !playerController.isCrashed) {
        // Near miss (擦身而過鑽車縫): grants slipstream boost & keeps stunt chain alive
        const now = performance.now();
        if (!veh.nearMissAt || now - veh.nearMissAt > 2800) {
          veh.nearMissAt = now;
          playerController.triggerSlipstreamBoost?.(1.15);
          const isThreadNeedle = this.lastNearMissTime && (now - this.lastNearMissTime < 1800);
          this.lastNearMissTime = now;
          if (isTaxi && dist < 2.3) {
            this.triggerCombo('【剪刀腳極限切入小黃前方】運將氣急敗壞！', 500);
            this.sound?.speak('運將：『閃啦！沒看到我在切車道喔！』');
          } else if (isThreadNeedle) {
            this.triggerCombo('【台灣鑽車縫大神】極限連閃尾流推進！', 350);
          } else {
            this.triggerCombo('擦身而過・尾流加速！', 180);
          }
        }
      }
    });

    // 6. Update Speed Trap Cameras (科技執法測速照相機)
    this.speedCameras.forEach(cam => {
      const dist = cam.pos.distanceTo(playerPos);
      if (dist < 14) {
        if (playerSpeed > 60 && !cam.triggered) {
          cam.triggered = true;

          // Check if player is doing a wheelie to hide license plate!
          if (playerController.isPlateHidden) {
            this.triggerCombo('神之翹孤輪遮牌！避開測速罰單！', 1200);
            this.sound?.speak('漂亮！翹孤輪成功躲過測速照相！');
          } else {
            // Flashed and ticketed!
            if (cam.flashMesh) {
              cam.flashMesh.visible = true;
              setTimeout(() => { if (cam.flashMesh) cam.flashMesh.visible = false; }, 180);
            }
            if (this.onScreenFlash) this.onScreenFlash();
            this.sound?.playCameraShutter();
            this.sound?.speak('國家級追焦！超速拍照罰單！');
            if (this.onFineEvent) this.onFineEvent('【科技執法】超速拍照罰單', 300);
          }
        }
      } else if (dist > 30) {
        cam.triggered = false;
      }
    });

    // 7. Update Citizen Snitches (檢舉魔人)
    this.snitches.forEach(s => {
      s.blinkTimer = (s.blinkTimer || 0) + dt;
      if (s.recLed) {
        s.recLed.visible = Math.floor(s.blinkTimer * 4) % 2 === 0;
      }

      const dist = s.pos.distanceTo(playerPos);
      if (dist < 12) {
        // Snitch takes photo if player is riding on sidewalk!
        const isOnSidewalk = this.offCarriageway ? this.offCarriageway(playerPos.x, playerPos.z) : Math.abs(playerPos.x) > 6.8;
        if (isOnSidewalk && !s.triggered && playerSpeed > 10) {
          s.triggered = true;
          if (s.flashBulb) {
            s.flashBulb.visible = true;
            const t = setTimeout(() => { if (s.flashBulb) s.flashBulb.visible = false; }, 180);
            t?.unref?.();
          }
          if (this.onScreenFlash) this.onScreenFlash();
          this.sound?.playCameraShutter();
          this.sound?.speak('檢舉魔人拍照！違規行駛人行道！');
          if (this.onFineEvent) this.onFineEvent('【檢舉魔人】違規行駛人行道', 200);
        }
      } else if (dist > 25) {
        s.triggered = false;
      }
    });

    // 8. Update Temple Fair Parade (宮廟神轎隊伍)
    this.templeParades.forEach(p => {
      p.swayTimer += dt;
      // Palanquin sways back and forth across road
      const swing = Math.sin(p.swayTimer * 1.5) * p.sway;
      p.mesh.position.x = p.baseX + Math.cos(p.face) * swing;
      p.mesh.position.z = p.baseZ - Math.sin(p.face) * swing;
      p.mesh.rotation.y = p.face + Math.sin(p.swayTimer * 2.0) * 0.25;

      const dist = p.mesh.position.distanceTo(playerPos);
      if (dist < 18 && Math.random() < 0.02) {
        this.sound?.playTempleGong();
      }

      if (dist < 2.0) {
        playerController.triggerCrash(14);
        this.sound?.speak('迎媽祖請注意路況！');
      }
    });

    // 9. Update Firecracker Roll (大地雷鞭炮陣)
    this.firecrackers.forEach(fc => {
      const dist = fc.pos.distanceTo(playerPos);
      if (dist < 3.2 && !fc.triggered) {
        fc.triggered = true;
        this.sound?.playFirecrackers();
        // Violently jolts the scooter cargo
        playerController.bumpJolt = 0.55;
        this.triggerCombo('炸邯鄲大吉大利！勇闖鞭炮陣！', 1500);
        this.sound?.speak('好彩頭！炸邯鄲大吉大利！');
      }
    });

    // 10. Update Road Potholes (道路補丁坑洞)
    this.potholes.forEach(pot => {
      const dist = pot.pos.distanceTo(playerPos);
      if (dist < pot.radius && playerSpeed > 15) {
        playerController.bumpJolt = Math.max(playerController.bumpJolt, 0.4);
      }
    });

    // 10.5. Update Taiwanese Cast-Iron Manholes (道路人孔蓋)
    this.manholeCovers.forEach(mh => {
      const dist = mh.pos.distanceTo(playerPos);
      if (dist < mh.radius) {
        if (!mh.onCover) {
          mh.onCover = true;
          this.sound?.playManholeClank?.();
          playerController.bumpJolt = Math.max(playerController.bumpJolt, 0.28);

          // If road is wet or player is leaning into hard turn:
          const isWet = playerController.isOnWetLine || (playerController.roadFrictionMultiplier && playerController.roadFrictionMultiplier < 0.85);
          if (isWet && Math.abs(playerController.rollAngle) > 0.18 && !mh.driftBonusAwarded) {
            mh.driftBonusAwarded = true;
            this.sound?.playBrakeSqueal?.();
            this.triggerCombo('【鐵蓋水上漂】人孔蓋滑移神走位！', 450);
          }
        }
      } else {
        mh.onCover = false;
      }
    });

    // 11. Update Scrap Cardboard Tricycle (資源回收阿伯紙箱三輪車 - 動態散落與繞錐)
    this.tricycles.forEach(t => {
      t.swayTimer += dt;
      // Precarious swaying stack
      if (t.stackPivot && !t.mesh.userData.isScattered) {
        t.stackPivot.rotation.z = Math.sin(t.swayTimer * 2.8) * 0.12;
      }

      // Slowly pedal forward along road
      const tricycleHeading = this.rideAlong(t, t.mesh.position, t.speed * dt, null, false);
      if (t.rail) t.mesh.rotation.y = tricycleHeading;
      t.pos.copy(t.mesh.position);

      const dist = t.pos.distanceTo(playerPos);
      const isHonking = Boolean(playerController.keys['h'] || playerController.hornPressed);

      // Close honking (<4.2m) triggers box spill
      if (dist < 4.2 && isHonking && !t.mesh.userData.isScattered) {
        t.mesh.userData.scatterBoxes?.();
        this.sound?.speak('哎呀！阿伯的紙箱掉滿地啦！');
      }

      // Hit cardboard cart
      if (dist < 1.4) {
        if (!t.mesh.userData.isScattered) {
          t.mesh.userData.scatterBoxes?.();
        }
        playerController.triggerCrash(10);
        this.sound?.speak('撞到紙箱啦！');
      }

      // Close call dodge combo or Slalom Dodge combo
      if (!t.dodgeAwarded && dist < 3.2 && playerSpeed > 24 && !playerController.isCrashed) {
        t.dodgeAwarded = true;
        if (t.mesh.userData.isScattered) {
          this.triggerCombo('【紙箱骨牌極限繞錐】', 750);
          this.sound?.speak('神之走位！完美繞過散落紙箱！');
        } else {
          this.triggerCombo('極限閃避阿伯回收車！', 700);
        }
      }
    });

    // 12. Update Broadcast Sound Truck (土窯雞/炭烤地瓜廣播發財車)
    this.soundTrucks.forEach(st => {
      const dist = st.pos.distanceTo(playerPos);

      // Pulse sound wave rings
      if (st.soundWaveRing) {
        st.waveScale += dt * 3.5;
        if (st.waveScale > 4.5) st.waveScale = 1.0;
        st.soundWaveRing.scale.set(st.waveScale, st.waveScale, 1.0);
        st.soundWaveRing.material.opacity = Math.max(0, 1.0 - (st.waveScale / 4.5));
      }

      // Proximity broadcast & warm chicken drop
      if (dist < 24) {
        st.broadcastCooldown -= dt;
        if (st.broadcastCooldown <= 0) {
          st.broadcastCooldown = 15;
          const phrases = [
            '土窯雞～好吃的土窯雞又來了！',
            '香熱炭烤～金山紅心地瓜！',
            '土窯脆皮烤雞，新鮮出爐！'
          ];
          const chosen = phrases[Math.floor(Math.random() * phrases.length)];
          this.sound?.speak(chosen);
        }

        // If player honks or drafts near truck, truck greets & drops a steaming roast chicken package!
        const isHonking = Boolean(playerController.keys['h'] || playerController.hornPressed);
        if ((isHonking || dist < 12) && !st.chickenDropped) {
          st.chickenDropped = true;
          st.honkGreeted = true;
          this.triggerCombo('熱情土窯雞打招呼！', 400);
          this.sound?.speak('少年欸！辛苦了，剛出爐土窯雞送你補一下！');

          // Spawn 3D Steaming Roast Chicken Package Drop
          const chickenGroup = new THREE.Group();
          chickenGroup.name = 'roastChickenPickup';
          const dropX = st.pos.x + (Math.random() - 0.5) * 1.2;
          const dropZ = st.pos.z - 3.2;
          chickenGroup.position.set(dropX, 0.45, dropZ);

          const boxMat = new THREE.MeshStandardMaterial({
            color: 0xffa000,
            roughness: 0.35,
            metalness: 0.5,
            emissive: 0xff6f00,
            emissiveIntensity: 0.6
          });
          const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.38), boxMat);
          chickenGroup.add(boxMesh);

          const haloGeo = new THREE.RingGeometry(0.32, 0.5, 16);
          haloGeo.rotateX(-Math.PI / 2);
          const haloMat = new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
          const halo = new THREE.Mesh(haloGeo, haloMat);
          halo.position.y = -0.16;
          chickenGroup.add(halo);

          this.scene.add(chickenGroup);
          this.roastChickenPickups.push({
            mesh: chickenGroup,
            pos: new THREE.Vector3(dropX, 0.45, dropZ),
            active: true
          });
        }
      }
    });

    // 12.5 Update Roast Chicken Pickups (土窯雞補給包拾取)
    this.roastChickenPickups.forEach(rc => {
      if (!rc.active) return;
      rc.mesh.rotation.y += dt * 3.0;
      rc.mesh.position.y = 0.45 + Math.sin(Date.now() * 0.006) * 0.08;

      const cDist = rc.pos.distanceTo(playerPos);
      if (cDist < 1.8) {
        rc.active = false;
        if (rc.mesh.parent) rc.mesh.parent.remove(rc.mesh);
        this.sound?.speak('讚啦！熱騰騰土窯雞補充體力！');
        this.triggerCombo('【土窯雞暖心補給】美味回魂！', 800);
        if (this.onBonusCash) this.onBonusCash(180);
        if (playerController.restoreCargoCondition) {
          playerController.restoreCargoCondition();
        }
        if (this.onBobaHeal) {
          this.onBobaHeal(50);
        }
      }
    });

    // 13. Update Roadwork Steel Jump Plates (道路施工鋼板跳台)
    this.steelPlates.forEach(sp => {
      // Blinking strobe lights
      sp.hazardTimer += dt;
      const isStrobeOn = Math.floor(sp.hazardTimer * 6) % 2 === 0;
      sp.strobes.forEach(s => { s.visible = isStrobeOn; });

      // Check if scooter is currently over the plate
      // In the plate's own frame, so a plate turned to a real street still works.
      const plateTurn = sp.mesh.rotation.y, plateDx = playerPos.x - sp.pos.x, plateDz = playerPos.z - sp.pos.z;
      const onX = Math.abs(plateDx * Math.cos(plateTurn) - plateDz * Math.sin(plateTurn)) < (sp.width / 2);
      const onZ = Math.abs(plateDx * Math.sin(plateTurn) + plateDz * Math.cos(plateTurn)) < (sp.length / 2);

      if (onX && onZ) {
        if (!sp.onPlate) {
          sp.onPlate = true;
          // Just entered plate: metallic clang sound!
          this.sound?.playMetalClang();
          playerController.bumpJolt = Math.max(playerController.bumpJolt, 0.28);

          // Launch physical ramp jump when hitting steel plate at speed or wheelie!
          if (playerController.isWheelie || playerSpeed > 40) {
            const upVel = playerController.isWheelie ? 6.4 : 5.2;
            playerController.launchJump?.(upVel);
            if (!sp.jumpAwarded) {
              sp.jumpAwarded = true;
              this.triggerCombo('飛越施工鋼板！', 600);
              this.sound?.speak('水喔！神之飛越鋼板！');
              const tj = setTimeout(() => { sp.jumpAwarded = false; }, 6000);
              tj?.unref?.();
            }
          }
        }
      } else {
        sp.onPlate = false;
      }
    });

    // 14. Update Trackside Photographers (北宜追焦大砲手 - 特技快門捕捉與分紅)
    this.photographers.forEach(p => {
      p.cooldown -= dt;
      const dist = p.pos.distanceTo(playerPos);

      // Trigger flash when rider passes with high roll lean, power-slide, or wheelie at speed
      if (dist < 15 && p.cooldown <= 0) {
        const isLeaning = Math.abs(playerController.rollAngle) > 0.24;
        const isExtremeStunt = Boolean(
          playerController.isPowerSliding ||
          playerController.isWheelie ||
          Math.abs(playerController.rollAngle) > 0.32
        );
        if ((isLeaning || isExtremeStunt) && playerSpeed > 32) {
          p.cooldown = 7.0;

          // Flash strobe light (double burst on extreme stunt)
          if (p.flashBulb) {
            p.flashBulb.visible = true;
            const t1 = setTimeout(() => { if (p.flashBulb) p.flashBulb.visible = false; }, 160);
            t1?.unref?.();
            if (isExtremeStunt) {
              const t2 = setTimeout(() => { if (p.flashBulb) p.flashBulb.visible = true; }, 240);
              t2?.unref?.();
              const t3 = setTimeout(() => { if (p.flashBulb) p.flashBulb.visible = false; }, 380);
              t3?.unref?.();
            }
          }

          if (this.onScreenFlash) this.onScreenFlash();
          this.sound?.playCameraShutter();

          const leanDeg = Math.round(Math.abs(playerController.rollAngle) * (180 / Math.PI));
          const speedKmH = Math.round(playerSpeed * 3.6);
          let stuntType = '北宜帥氣出彎';
          if (playerController.isWheelie) stuntType = '【孤輪升空・翹孤輪特技】';
          else if (playerController.isPowerSliding) stuntType = '【極限動力滑胎・山道甩尾】';
          else if (playerController.isAirborne) stuntType = '【神之飛躍・騰空特技】';
          else if (leanDeg >= 30) stuntType = '【極限壓車・貼地磨中柱】';
          else if (leanDeg >= 20) stuntType = '【完美外線・內傾壓彎】';

          let rating = 'A';
          let bounty = 120;
          if (isExtremeStunt && (leanDeg >= 28 || playerController.isWheelie || playerController.isPowerSliding) && speedKmH >= 45) {
            rating = 'SSS';
            bounty = 350;
          } else if (isExtremeStunt || speedKmH >= 40) {
            rating = 'S';
            bounty = 200;
          }

          if (this.onStuntPhoto) {
            this.onStuntPhoto({
              rating,
              leanDeg,
              speedKmH,
              stuntType,
              bounty
            });
          }

          if (isExtremeStunt) {
            this.triggerCombo(`📸 追焦大神認證【${rating}級】帥照！`, 1200);
            this.sound?.speak('太神啦！北宜追焦頭版封面就是你！');
          } else {
            this.triggerCombo(`北宜帥氣壓車追焦【${rating}級】！`, 800);
            this.sound?.speak('帥喔！極限壓車入鏡！');
          }
        }
      }
    });

    // 16. Update Betel Nut Kiosks & Iced Water Nitro Pickups (雙子星檳榔攤 ＆ 結冰水)
    this.betelNutKiosks.forEach(k => {
      // Rotate Peacock neon rainbow rings
      if (k.peacockMesh) {
        k.peacockMesh.rotation.z += dt * 3.5;
      }

      // Bobbing and rotating 3D Nitro bottle
      if (k.bottleMesh && k.bottleActive) {
        k.bottleMesh.rotation.y += dt * 2.8;
        k.bottleMesh.position.y = k.bottleHome.y + Math.sin(Date.now() * 0.006) * 0.12;

        // Check player pickup
        const bottleWorld = k.bottleHome.clone()
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), k.mesh.rotation.y)
          .add(k.pos);

        const distToBottle = bottleWorld.distanceTo(playerPos);
        if (distToBottle < 2.0) {
          k.bottleActive = false;
          k.bottleMesh.visible = false;
          k.respawnTimer = 18.0;

          // Trigger Nitro Boost!
          playerController.triggerNitro(6.0);
          this.sound?.speak('喝了再上！結冰水神力加持！');
        }
      } else if (!k.bottleActive) {
        k.respawnTimer -= dt;
        if (k.respawnTimer <= 0) {
          k.bottleActive = true;
          if (k.bottleMesh) k.bottleMesh.visible = true;
        }
      }
    });

    // 17. Update Police DUI Checkpoints (警察路檢酒測臨檢站)
    this.policeCheckpoints.forEach(cp => {
      // Red & Blue Emergency Strobe alternation
      cp.strobeTimer += dt;
      const isRed = Math.floor(cp.strobeTimer * 10) % 2 === 0;
      if (cp.redStrobe) cp.redStrobe.visible = isRed;
      if (cp.blueStrobe) cp.blueStrobe.visible = !isRed;

      // Waving Traffic Baton Arm
      if (cp.batonArm) {
        cp.batonArm.rotation.z = Math.sin(Date.now() * 0.007) * 0.5;
      }

      const dist = cp.pos.distanceTo(playerPos);

      // Checkpoint Interaction
      if (dist < 18) {
        // Scenario A: Player stops for breathalyzer test (speed < 4 km/h)
        if (playerSpeed < 4 && dist < 5.0 && !cp.checked) {
          cp.checked = true;
          cp.passAwarded = true;
          this.sound?.speak('酒測值 0.00！警官：『外送員辛苦了，快去送吧！』');
          this.triggerCombo('酒測零檢出安全過關！', 800);
          if (this.onFineEvent) {
            this.onFineEvent('【警察嘉獎】酒測零檢出獎金', -200); // negative fine = extra tip reward!
          }
        }
        // Scenario B: Player speeds past (> 38 km/h)
        else if (playerSpeed > 38 && dist < 6.5 && !cp.checked && !cp.escapeAwarded) {
          cp.checked = true;
          if (playerController.isWheelie || Math.abs(playerController.rollAngle) > 0.2) {
            // Skillful evasion!
            cp.escapeAwarded = true;
            this.triggerCombo('華麗衝破警察臨檢！', 1500);
            this.sound?.speak('狂飆衝過去了！好大的膽子！');
          } else {
            // Ticketed for running roadblock!
            // A rider on their very first order gets a warning: the checkpoint is 60 m
            // from where the game starts, before they have learnt to read the road.
            if (this.policeLenient) {
              this.sound?.speak('停車受檢！新來的喔？這次先口頭警告！');
              if (this.onFineEvent) this.onFineEvent('【口頭警告】臨檢要減速，這次先不開單', 0);
            } else {
              this.sound?.speak('停車受檢！拒絕臨檢開罰！');
              if (this.onFineEvent) {
                this.onFineEvent('【拒絕臨檢】逃逸拒檢罰單', 500);
              }
            }
          }
        }
      } else if (dist > 35) {
        cp.checked = false;
        cp.passAwarded = false;
        cp.escapeAwarded = false;
      }
    });

    // 17.5. Update Uncle Ming's Tire Pressure Pitstop (大眾機車行阿明打氣站)
    if (this.airPitstopPos) {
      this.airPitstopCooldown = Math.max(0, this.airPitstopCooldown - dt);
      const distToAir = playerPos.distanceTo(this.airPitstopPos);
      if (distToAir < 2.6 && playerSpeed < 7.0 && this.airPitstopCooldown <= 0) {
        this.airPitstopCooldown = 20.0;
        playerController.tireBoostTimer = 20.0;
        playerController.isTireBoosted = true;
        this.sound?.playAirHose?.();
        this.sound?.speak?.('阿明老闆：『少年欸胎壓補飽囉！過彎抓地力提升！』');
        this.triggerCombo('【阿明機車行・胎壓飽滿！】抓地力+15%！', 400);
        playerController.triggerHaptic?.([30, 25, 45]);
      }
    }

    // 17.6. Update Roadside Sobriety Police Checkpoint (路口酒測臨檢站光效與檢驗)
    const sobriety = this.scene.getObjectByName('sobrietyCheckpoint');
    if (sobriety && sobriety.userData) {
      sobriety.userData.timer = (sobriety.userData.timer || 0) + dt;
      const isRed = Math.floor(sobriety.userData.timer * 8) % 2 === 0;
      if (sobriety.userData.redLed) sobriety.userData.redLed.visible = isRed;
      if (sobriety.userData.blueLed) sobriety.userData.blueLed.visible = !isRed;
      if (sobriety.userData.beaconLight) {
        sobriety.userData.beaconLight.color.setHex(isRed ? 0xff1744 : 0x00e5ff);
      }
    }

    if (this.sobrietyStationPos) {
      const distToSobriety = playerPos.distanceTo(this.sobrietyStationPos);
      if (distToSobriety < 6.5) {
        if (playerSpeed <= 22 && !this.sobrietyStationChecked) {
          this.sobrietyStationChecked = true;
          this.sound?.speak?.('酒測值 0.00！警官：『外送員辛苦了，注意安全！』');
          this.triggerCombo('【酒測零檢出・模範騎士】安全過關！', 600);
          if (this.onFineEvent) {
            this.onFineEvent('【警察嘉獎】酒測零檢出獎勵金', -250);
          }
        } else if (playerSpeed > 36 && !this.sobrietyStationChecked) {
          this.sobrietyStationChecked = true;
          this.sound?.speak?.('嗶嗶！停車受檢！竟然強行衝卡！');
          this.triggerCombo('【強行衝破酒測臨檢站】！', 900);
          this.addWantedHeat(2);
        }
      } else if (distToSobriety > 35) {
        this.sobrietyStationChecked = false;
      }
    }

    // 18. Update Commuter Scooter Swarm (台北橋機車瀑布通勤大潮)
    this.commuterScooters.forEach(cs => {
      cs.swayTimer = (cs.swayTimer || 0) + dt;
      cs.speed = cs.speed || 0;
      cs.laneX = cs.laneX ?? cs.pos.x;
      // Commuters ride steadily forward
      const commuterHeading = this.rideAlong(cs, cs.pos, cs.speed * dt, { base: cs.laneX, offset: Math.sin(cs.swayTimer * 1.5) * 0.4 }, false);
      if (cs.mesh) cs.mesh.position.copy(cs.pos);
      if (cs.rail && cs.mesh) cs.mesh.rotation.y = commuterHeading;

      // Wrap around world
      if (!cs.rail && cs.pos.z > 175) {
        cs.pos.z = -175;
      }

      const dist = cs.pos.distanceTo(playerPos);

      // Crash with commuter
      if (dist < 1.3) {
        playerController.triggerCrash?.(8);
        this.sound?.speak('逼三小啦！');
      }

      // Close weave combo (台北橋車陣鑽車縫)
      if (!cs.dodgeAwarded && dist < 2.0 && playerSpeed > 28 && !playerController.isCrashed) {
        cs.dodgeAwarded = true;
        this.triggerCombo('台北橋車陣鑽車縫！', 600);
        setTimeout(() => { cs.dodgeAwarded = false; }, 4000);

        // Taipei Bridge Scooter Waterfall Multi-Weave Surge
        this.waterfallWeaveCount++;
        if (this.waterfallWeaveCount >= 3 && !this.waterfallComboAwarded) {
          this.waterfallComboAwarded = true;
          this.triggerCombo('【台北橋機車瀑布大突圍】世界奇觀百車爭道！', 1000);
          this.sound?.speak?.('台北橋機車瀑布！世界奇觀看我鑽過去！');
        }
      }
    });

    // 19. Update Street Tyrant Space Hogs (路霸佔位器碰撞掃除)
    this.streetHogs.forEach(hog => {
      if (hog.cleared) return;
      const dist = hog.pos.distanceTo(playerPos);
      if (dist < 1.25) {
        hog.cleared = true;
        // Tip over the obstacle with funny impulse
        hog.mesh.rotation.z = (Math.random() > 0.5 ? 1 : -1) * 1.2;
        hog.mesh.rotation.x = 0.5;
        hog.mesh.position.y = 0.1;
        hog.mesh.position.x += (hog.mesh.position.x > playerPos.x ? 0.6 : -0.6);

        this.sound?.playCrash(0.6);
        this.sound?.speak('路霸退散！');
        this.triggerCombo('掃除違規路霸！', 400);

        // Small bump to player scooter without completely crashing
        playerController.bumpJolt = 0.45;
      }
    });

    // 20. Update Yellow Municipal Garbage Trucks (清潔隊黃色垃圾車)
    this.garbageTrucks.forEach(gt => {
      // Rotating Amber Beacons
      gt.beaconTimer += dt * 8;
      const bOn = Math.floor(gt.beaconTimer) % 2 === 0;
      if (gt.beaconL) gt.beaconL.visible = bOn;
      if (gt.beaconR) gt.beaconR.visible = !bOn;

      // Slow crawl forward
      const garbageHeading = this.rideAlong(gt, gt.pos, gt.speed * dt);
      gt.mesh.position.copy(gt.pos);
      if (gt.rail) gt.mesh.rotation.y = garbageHeading;

      const targetRing = gt.mesh.getObjectByName('trashTargetRing');
      if (targetRing) targetRing.rotation.z += dt * 3.2;

      const dist = gt.pos.distanceTo(playerPos);

      // Play Maiden's Prayer melody tone cues when close
      if (dist < 22) {
        gt.chimeTimer -= dt;
        if (gt.chimeTimer <= 0) {
          gt.chimeTimer = 8.0;
          this.sound?.playTone(659.25, 0.22, 'triangle', 0.15); // E5
          setTimeout(() => this.sound?.playTone(587.33, 0.22, 'triangle', 0.15), 250); // D5
          setTimeout(() => this.sound?.playTone(523.25, 0.32, 'triangle', 0.15), 500); // C5
        }
      }

      // 3D Trash-Bag Parabolic Toss into Rear Hopper (追垃圾車給愛麗絲神準投袋)
      gt.tossCooldown = Math.max(0, (gt.tossCooldown || 0) - dt);
      if (dist < 7.5 && dist > 2.6 && gt.tossCooldown <= 0 && !gt.flyingBag && !playerController.isCrashed) {
        gt.tossCooldown = 14.0;
        const bagGroup = new THREE.Group();
        const bagBody = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.26, 1),
          new THREE.MeshStandardMaterial({ color: 0x0288d1, roughness: 0.3 })
        );
        const knot = new THREE.Mesh(
          new THREE.ConeGeometry(0.12, 0.16, 6),
          new THREE.MeshStandardMaterial({ color: 0x0288d1, roughness: 0.3 })
        );
        knot.position.y = 0.24;
        bagGroup.add(bagBody, knot);
        bagGroup.position.copy(playerPos).add(new THREE.Vector3(0, 1.1, 0));
        this.scene.add(bagGroup);
        gt.flyingBag = {
          mesh: bagGroup,
          startPos: bagGroup.position.clone(),
          progress: 0
        };
      }

      if (gt.flyingBag) {
        gt.flyingBag.progress += dt / 0.42;
        const t = Math.min(1, gt.flyingBag.progress);
        const hopperWorld = gt.pos.clone().add(new THREE.Vector3(0, 1.35, -3.5));
        gt.flyingBag.mesh.position.lerpVectors(gt.flyingBag.startPos, hopperWorld, t);
        gt.flyingBag.mesh.position.y += Math.sin(t * Math.PI) * 2.1;
        gt.flyingBag.mesh.rotation.x += dt * 10;
        gt.flyingBag.mesh.rotation.z += dt * 8;
        if (t >= 1) {
          this.scene.remove(gt.flyingBag.mesh);
          gt.flyingBag = null;
          this.sound?.playCelebrationChime?.();
          this.triggerCombo('🗑️ 追垃圾車神準拋投進袋！', 900);
          this.sound?.speak('給愛麗絲神準投籃！清潔隊阿姨給你比個讚！');
          if (this.onFineEvent) {
            this.onFineEvent('【環保局嘉獎】追垃圾車神準投袋獎金', -150);
          }
        }
      }

      // Crash with garbage truck
      if (dist < 2.5) {
        playerController.triggerCrash(10);
        this.sound?.speak('撞到垃圾車啦！');
      }

      // Close overtake combo
      if (!gt.dodgeAwarded && dist < 3.8 && playerSpeed > 30 && !playerController.isCrashed) {
        gt.dodgeAwarded = true;
        this.triggerCombo('超車清潔隊垃圾車！', 750);
        setTimeout(() => { gt.dodgeAwarded = false; }, 6000);
      }
    });

    // 21. Update Rival Delivery Monkeys (雙開搶單外送猴子)
    this.rivalMonkeys.forEach(rm => {
      rm.swayTimer += dt * 2.5;
      rm.stunTimer = Math.max(0, (rm.stunTimer || 0) - dt);
      const speedMult = rm.stunTimer > 0 ? 0.45 : 1.0;

      // Fast weaving forward (slows down and wobbles when intimidated by horn!)
      const rivalHeading = this.rideAlong(rm, rm.pos, rm.speed * speedMult * dt,
        { base: rm.laneX, offset: Math.sin(rm.swayTimer) * (rm.rail ? 1.2 : 2.2) + (rm.stunTimer > 0 ? Math.sin(rm.swayTimer * 6) * 0.65 : 0) }, false);
      rm.mesh.position.copy(rm.pos);
      rm.mesh.rotation.y = rivalHeading + Math.sin(rm.swayTimer) * 0.18;
      rm.mesh.rotation.z = rm.stunTimer > 0 ? Math.sin(rm.swayTimer * 8) * 0.22 : -Math.cos(rm.swayTimer) * 0.14;

      const crown = rm.mesh.getObjectByName('rivalCrownBeacon');
      if (crown) crown.rotation.y += dt * 4.2;

      if (!rm.rail && rm.pos.z > 175) rm.pos.z = -175;

      const dist = rm.pos.distanceTo(playerPos);

      // Horn Intimidation Duel (按喇叭逼退搶單猴)
      if (dist < 8.5 && (playerController.keys?.['h'] || playerController.hornPressed) && !rm.intimidated) {
        rm.intimidated = true;
        rm.stunTimer = 3.0;
        playerController.triggerSlipstreamBoost?.(1.4);
        this.onRivalIntimidated?.(3.5);
        this.triggerCombo('🛵 喇叭逼退搶單猴！對手減速讓道！', 650);
        this.sound?.speak('拍謝啦車神！這單讓給你送！');
        setTimeout(() => { rm.intimidated = false; }, 9000);
      }

      // Shouting & Order Alert
      if (dist < 16) {
        rm.yellCooldown -= dt;
        if (rm.yellCooldown <= 0) {
          rm.yellCooldown = 12.0;
          this.sound?.playTone(880, 0.12, 'sawtooth', 0.2); // notification ding
          setTimeout(() => this.sound?.playTone(1174.66, 0.2, 'sine', 0.2), 120);
          const yells = [
            '叮咚！外送新訂單！',
            '這單是我的！閃開啦！',
            '雙開搶單才是財富密碼！',
            '不要擋我外送搶單！'
          ];
          const chosen = yells[Math.floor(Math.random() * yells.length)];
          this.sound?.speak(chosen);
        }
      }

      // Crash with monkey
      if (dist < 1.4) {
        playerController.triggerCrash(9);
        this.sound?.speak('互相傷害啦！');
      }

      // Overtake rival delivery monkey with slipstream draft boost
      if (!rm.dodgeAwarded && dist < 2.8 && playerSpeed > 35 && !playerController.isCrashed) {
        rm.dodgeAwarded = true;
        playerController.triggerSlipstreamBoost?.(1.2);
        this.onRivalIntimidated?.(2.0);
        this.triggerCombo('⚡ 刷卡超車搶單猴！尾流加速啟動！', 800);
        this.sound?.speak('猴子甘拜下風！');
        const tRival = setTimeout(() => { rm.dodgeAwarded = false; }, 8000);
        tRival?.unref?.();
      }
    });

    // 22. Update Night Market Food Stalls (夜市特色攤販蒸氣與飄香)
    this.marketStalls.forEach(st => {
      // Animate rising steam puffs
      if (st.mesh.userData?.steamPuffs) {
        st.mesh.userData.steamPuffs.forEach(puff => {
          puff.position.y += dt * (puff.userData.speed || 0.4);
          const h = puff.position.y;
          if (h > 1.2) {
            puff.position.y = 0;
            puff.position.x = (Math.random() - 0.5) * 0.35;
            puff.position.z = (Math.random() - 0.5) * 0.3;
          }
          puff.material.opacity = Math.max(0, 0.4 * (1 - h / 1.2));
          puff.scale.setScalar(1 + h * 0.8);
        });
      }

      const dist = st.pos.distanceTo(playerPos);
      if (!st.dodgeAwarded && dist < 2.8 && playerSpeed > 24 && !playerController.isCrashed) {
        st.dodgeAwarded = true;
        const stallNames = ['炭烤香腸攤', '黑糖地瓜球攤', '深坑酥炸臭豆腐攤', '度小月切仔麵老攤'];
        const stallName = stallNames[(st.type || 0) % 4];
        this.triggerCombo(`穿梭夜市${stallName}！香氣撲鼻！`, 350);
        const tStall = setTimeout(() => { st.dodgeAwarded = false; }, 6000);
        tStall?.unref?.();
      }

      // Traditional Danzai/Qiezai noodle hot soup serving & boba cargo restore
      if (st.type === 3 && dist < 2.6 && playerSpeed < 8 && !st.soupServed && !playerController.isCrashed) {
        st.soupServed = true;
        this.sound?.speak?.('頭家阿伯：『少年欸辛苦啦，燙碗切仔麵呼你補元氣！』');
        this.triggerCombo('【熱呼呼切仔麵暖胃】珍奶防漏度全滿！', 500);
        this.onBobaHeal?.(100);
        playerController.restoreCargoCondition?.();
        const tSoup = setTimeout(() => { st.soupServed = false; }, 15000);
        tSoup?.unref?.();
      }
    });

    // 22.5. Update Police Spike Strips (警方破胎釘刺帶)
    this.spikeStrips.forEach(sp => {
      sp.strobeTimer = (sp.strobeTimer || 0) + dt;
      if (sp.led) {
        sp.led.visible = Math.floor(sp.strobeTimer * 8) % 2 === 0;
      }

      const dist = sp.pos.distanceTo(playerPos);
      if (dist < 2.2) {
        // Airborne / Wheelie Jump Evasion
        if ((playerController.isWheelie || playerController.isAirborne) && !sp.evaded) {
          sp.evaded = true;
          this.triggerCombo('【神之飛越破胎釘刺帶！】警網攔截失敗！', 1600);
          this.sound?.speak('神之起跳！完全沒刺到輪胎！');
        } else if (!playerController.isWheelie && !playerController.isAirborne && !sp.triggered && Math.abs(playerPos.x - sp.pos.x) < 2.4) {
          sp.triggered = true;
          playerController.speed *= 0.35;
          playerController.emitGutterSparks?.(playerPos);
          this.sound?.playWallScrape?.();
          this.sound?.speak('糟糕！壓到警方破胎釘刺帶啦！');
          if (this.onFineEvent) this.onFineEvent('【刺穿輪胎】強行衝越攔截點', 350);
        }
      } else if (dist > 15) {
        sp.triggered = false;
        sp.evaded = false;
      }
    });

    // 22.6. Update Taipower Landscape Transformer Boxes & Stunt Jump Ramps
    this.transformerBoxes.forEach(tb => {
      const dist = tb.pos.distanceTo(playerPos);
      if (dist < 3.2) {
        // High-speed ramp launch or wheelie jump
        if ((playerSpeed > 28 || playerController.isWheelie) && !tb.jumpAwarded) {
          tb.jumpAwarded = true;
          playerController.launchJump?.(5.8);
          this.sound?.playMetalClang?.();
          this.sound?.speak?.('神之起飛！變電箱當跳台在飛！');
          this.triggerCombo('【台電彩繪變電箱神技飛越！】山水畫捷徑！', 1300);
          const tj = setTimeout(() => { tb.jumpAwarded = false; }, 6000);
          tj?.unref?.();
        } else if (dist < 1.45 && !playerController.isAirborne && !playerController.isWheelie) {
          // Low speed brush or clip: electric arc deflection
          if (tb.arcMesh) {
            tb.arcMesh.material.opacity = 0.9;
            setTimeout(() => { if (tb.arcMesh) tb.arcMesh.material.opacity = 0.0; }, 200)?.unref?.();
          }
          const pushDir = Math.sign(playerPos.x - tb.pos.x) || 1;
          playerController.position.x += pushDir * 0.4;
          playerController.speed *= 0.85;
          this.sound?.playTone?.(880, 0.1, 'sawtooth', 0.2);
          if (!tb.shockAwarded) {
            tb.shockAwarded = true;
            this.triggerCombo('【微觸電麻感！】好險輪胎有絕緣！', 200);
            const ts = setTimeout(() => { tb.shockAwarded = false; }, 4000);
            ts?.unref?.();
          }
        }
      } else if (dist > 25) {
        tb.jumpAwarded = false;
        tb.shockAwarded = false;
      }
    });

    // 22.7. Update Wheeled Municipal Recycling Bins (環保局雙輪資源回收子母桶)
    this.recyclingBins.forEach(bin => {
      const dist = bin.pos.distanceTo(playerPos);
      if (dist < 2.5 && dist > 1.25 && playerSpeed > 22 && Math.abs(playerController.rollAngle) > 0.16 && !bin.dodgeAwarded) {
        bin.dodgeAwarded = true;
        this.triggerCombo('【巷弄子母回收桶極限穿梭】靈巧游刃有餘！', 450);
        const td = setTimeout(() => { bin.dodgeAwarded = false; }, 5000);
        td?.unref?.();
      } else if (dist < 1.25 && !bin.hit) {
        bin.hit = true;
        bin.mesh.rotation.x = 0.38;
        if (bin.lid) bin.lid.rotation.x = -0.8;
        this.sound?.playTone?.(520, 0.08, 'sawtooth', 0.25);
        this.triggerCombo('【撞翻資源回收桶！】寶特瓶鋁罐散落一地！', 300);
      } else if (dist > 25) {
        bin.hit = false;
        bin.dodgeAwarded = false;
        bin.mesh.rotation.x = 0;
        if (bin.lid) bin.lid.rotation.x = 0;
      }
    });

    // 22.8. Update Corrugated Galvanized Iron Roof Sheets (防颱鐵皮浪板特技跳台)
    this.corrugatedSheets.forEach(sheet => {
      const dist = sheet.pos.distanceTo(playerPos);
      if (dist < 2.6) {
        if ((playerSpeed > 32 || playerController.isWheelie) && !sheet.jumpAwarded) {
          sheet.jumpAwarded = true;
          playerController.launchJump?.(7.2);
          this.sound?.playMetalClang?.();
          this.sound?.speak?.('水啦！鐵皮屋頂當跳台直接起飛！');
          this.triggerCombo('【神之起飛！防颱鐵皮浪板特技大跳台】', 1500);
          const tj = setTimeout(() => { sheet.jumpAwarded = false; }, 6000);
          tj?.unref?.();
        } else if (dist < 2.0 && playerSpeed > 26 && !sheet.dodgeAwarded && !sheet.jumpAwarded) {
          sheet.dodgeAwarded = true;
          this.triggerCombo('【強風吹落鐵皮極限閃避！】好險沒削頂！', 500);
          const td = setTimeout(() => { sheet.dodgeAwarded = false; }, 5000);
          td?.unref?.();
        }
      } else if (dist > 25) {
        sheet.jumpAwarded = false;
        sheet.dodgeAwarded = false;
      }
    });

    // 22.9. Update Smart Bus Stop Shelters (都會智慧型公車候車亭)
    this.busStops.forEach(bs => {
      const dist = bs.pos.distanceTo(playerPos);
      if (dist < 3.2 && playerSpeed > 32 && !bs.passed) {
        bs.passed = true;
        this.sound?.speak?.('公車司機：『少年欸！公車專用道騎這麼快！』');
        this.triggerCombo('【公車專用道神之匯流】運將阿北看傻眼！', 500);
        const tp = setTimeout(() => { bs.passed = false; }, 8000);
        tp?.unref?.();
      } else if (dist > 30) {
        bs.passed = false;
      }
    });

    // 22.10. Update Gas Cylinder Motorcycles & Gas Master Uncle (瓦斯行阿伯載鋼瓶機車)
    this.gasScooters.forEach(gs => {
      const gasHeading = this.rideAlong(gs, gs.pos, gs.speed * dt);
      gs.mesh.position.copy(gs.pos);
      if (gs.rail) gs.mesh.rotation.y = gasHeading;

      const dist = gs.pos.distanceTo(playerPos);
      const isHonking = Boolean(playerController.keys['h'] || playerController.hornPressed);

      // High tension slipstream draft behind gas cylinders
      if (dist < 4.5 && dist > 1.4 && playerSpeed > 20 && !gs.draftAwarded && !playerController.isCrashed) {
        gs.draftAwarded = true;
        playerController.triggerSlipstreamBoost?.(1.2);
        this.triggerCombo('【瓦斯阿伯後方緊迫盯人】玩命關頭台灣版！', 700);
        const td = setTimeout(() => { gs.draftAwarded = false; }, 6000);
        td?.unref?.();
      }

      // Honking horn at gas master
      if (dist < 6.5 && isHonking && !gs.honkGreeted) {
        gs.honkGreeted = true;
        this.sound?.speak?.('瓦斯阿伯：『肖年欸！後面載瓦斯桶不要逼太緊啦！』');
        this.triggerCombo('【瓦斯阿伯霸氣回嗆】載瓦斯免驚！', 400);
        const th = setTimeout(() => { gs.honkGreeted = false; }, 9000);
        th?.unref?.();
      }

      // Direct collision & gas valve leak
      if (dist < 1.35) {
        if (!gs.leaking) {
          gs.leaking = true;
          if (gs.vapor) {
            gs.vapor.material.opacity = 0.9;
            setTimeout(() => { if (gs.vapor) gs.vapor.material.opacity = 0.0; }, 2500)?.unref?.();
          }
          this.sound?.playTone?.(900, 0.15, 'sawtooth', 0.3);
          this.triggerCombo('【瓦斯鋼瓶猛烈撞擊洩氣！】嘶嘶作響！危險！', 300);
        }
        playerController.triggerCrash(12);
      } else if (dist > 25) {
        gs.leaking = false;
      }
    });

    // 22.11. Update 24H Arcade Claw Machine Kiosks (24小時無人選物夾娃娃機)
    this.clawMachines.forEach(cm => {
      const dist = cm.pos.distanceTo(playerPos);
      if (dist < 2.5 && playerSpeed < 6.0 && !cm.played && !playerController.isCrashed) {
        cm.played = true;
        if (cm.grabber) {
          cm.grabber.position.y -= 0.15;
          setTimeout(() => { if (cm.grabber) cm.grabber.position.y += 0.15; }, 1800)?.unref?.();
        }
        this.sound?.playTone?.(1046, 0.12, 'sine', 0.25);
        this.sound?.speak?.('恭喜夾中！金鏟子加持，小費大豐收！');
        this.triggerCombo('【夾娃娃機一夾入魂！】獲得金鏟子吉祥吊飾！', 600);
        this.onBonusCash?.(60);
      } else if (dist > 20) {
        cm.played = false;
      }
    });

    // 22.12. Update Curbside Rain Puddles & Splash Waves (暴雨積水水窪與水花漂移)
    this.rainPuddles.forEach(p => {
      // Animate concentric water wave ripples
      if (p.ripples) {
        p.ripples.forEach(r => {
          r.userData.scale = (r.userData.scale || 0.5) + (r.userData.speed || 1.2) * dt;
          if (r.userData.scale > (r.userData.maxScale || 2.2)) r.userData.scale = 0.4;
          r.scale.set(r.userData.scale, 1, r.userData.scale);
          r.material.opacity = Math.max(0, 0.55 * (1 - r.userData.scale / (r.userData.maxScale || 2.2)));
        });
      }

      const dist = p.pos.distanceTo(playerPos);
      if (dist < 2.4 && playerSpeed > 24 && !p.splashed && !playerController.isCrashed) {
        p.splashed = true;
        playerController.triggerHydroplane?.(1.4);
        playerController.emitWaterPlume?.(playerPos);
        this.sound?.playWaterSplash?.();
        this.triggerCombo('【神之水漂壓彎！】暴雨積水無所畏懼！', 900);
        const tp = setTimeout(() => { p.splashed = false; }, 6000);
        tp?.unref?.();
      }
    });

    // 22.13. Update Double Yellow Line Cat's Eyes (雙黃線貓眼石反光標記群)
    this.catsEyes.forEach(ce => {
      const dist = Math.abs(playerPos.z - ce.pos.z);
      const latOffset = Math.abs(playerPos.x - ce.pos.x);
      if (dist < 12.0 && latOffset < 0.38 && playerSpeed > 22 && !playerController.isCrashed) {
        playerController.bumpJolt = Math.max(playerController.bumpJolt || 0, 0.12);
        ce.rideTimer = (ce.rideTimer || 0) + dt;
        if (ce.rideTimer > 0.65 && !ce.awarded) {
          ce.awarded = true;
          this.triggerCombo('【走鋼索的男人！極限騎乘貓眼石中線】', 800);
        }
      } else {
        ce.rideTimer = Math.max(0, (ce.rideTimer || 0) - dt * 2);
        if (dist > 25) ce.awarded = false;
      }
    });

    // 22.14. Update Retro Shaved Ice Stalls (古早味黑糖剉冰老攤車)
    this.shavedIceStalls.forEach(st => {
      if (st.wheel) {
        st.wheel.rotation.x += dt * 4.5;
      }

      const dist = st.pos.distanceTo(playerPos);
      if (!st.dodgeAwarded && dist < 2.8 && playerSpeed > 24 && !playerController.isCrashed) {
        st.dodgeAwarded = true;
        this.triggerCombo('【古早味黑糖剉冰老攤】黑糖香氣消暑！', 350);
        const td = setTimeout(() => { st.dodgeAwarded = false; }, 6000);
        td?.unref?.();
      }

      // Slow stop near stall: enjoy cold shaved ice and restore cargo & boost
      if (dist < 2.6 && playerSpeed < 7.0 && !st.iceServed && !playerController.isCrashed) {
        st.iceServed = true;
        this.sound?.speak?.('頭家娘：『來！一碗滿滿黑糖剉冰消消暑！』');
        this.triggerCombo('【透心涼黑糖綜合剉冰】精力充沛！速度提升！', 500);
        this.onBobaHeal?.(100);
        playerController.restoreCargoCondition?.();
        playerController.tireBoostTimer = 18.0;
        playerController.isTireBoosted = true;
        const ti = setTimeout(() => { st.iceServed = false; }, 15000);
        ti?.unref?.();
      }
    });

    // 22.15. Update Bespoke Taiwanese District Landmarks & Cultural Playability Interactivity (4大特色城區互動與地標彩蛋)
    // 1. Yangmingshan Geothermal Sulfur Hot Spring (陽明山冷水坑地熱溫泉水療SPA)
    const ymPavilion = this.scene.getObjectByName('yangmingHotSpringPavilion');
    if (ymPavilion) {
      const hotSpringGroup = ymPavilion.getObjectByName('geothermalHotSpring');
      if (hotSpringGroup && hotSpringGroup.userData.steamPuffs) {
        hotSpringGroup.userData.steamPuffs.forEach(puff => {
          puff.position.y += (puff.userData.speed || 0.8) * dt;
          if (puff.position.y > (puff.userData.maxHeight || 3.8)) {
            puff.position.y = puff.userData.baseHeight || 0.6;
          }
          puff.scale.setScalar(0.7 + (puff.position.y / 3.8) * 0.8);
          if (puff.material) puff.material.opacity = Math.max(0, 0.45 * (1 - puff.position.y / 3.8));
        });
      }

    }
    // The trigger must not depend on finding the model: the landmark meshes are merged into the
    // static street batches in the game, so the named object only exists in tests.
    {
      const distYM = Math.hypot(playerPos.x - 6.5, playerPos.z - (-420));
      if (distYM < 6.5 && playerSpeed < 14.0 && !this.ymSpringHealed && !playerController.isCrashed) {
        this.ymSpringHealed = true;
        this.sound?.playHotSpringBubble?.();
        this.sound?.playWaterSplash?.();
        this.sound?.speak?.('陽明山冷水坑天然地熱溫泉：全車深層水療保養！');
        this.onBobaHeal?.(100);
        playerController.restoreCargoCondition?.();
        playerController.tireBoostTimer = 22.0;
        playerController.isTireBoosted = true;
        this.triggerCombo('【陽明山地熱溫泉SPA】全車保養煥然一新！', 800);
        const ty = setTimeout(() => { this.ymSpringHealed = false; }, 12000);
        ty?.unref?.();
      } else if (distYM > 20) {
        this.ymSpringHealed = false;
      }
    }

    // 2. Taipei 101 Skyscraper Strobe Light & Gogoro Battery Swapping Station (信義都會101航空警示燈與智慧換電站)
    const t101 = this.scene.getObjectByName('taipei101Skybridge');
    if (t101) {
      const strobe = t101.getObjectByName('strobeLight');
      if (strobe && strobe.material) {
        strobe.material.emissiveIntensity = ((Date.now() % 1000) < 300) ? 3.0 : 0.3;
      }

    }
    // The trigger must not depend on finding the model: the landmark meshes are merged into the
    // static street batches in the game, so the named object only exists in tests.
    {
      const dist101 = Math.hypot(playerPos.x - 58.5, playerPos.z - 348.5);
      if (dist101 < 4.2 && playerSpeed < 12.0 && !this.batterySwapped && !playerController.isCrashed) {
        this.batterySwapped = true;
        this.sound?.playUpgradeChime?.();
        this.sound?.speak?.('Gogoro 智慧換電站：『換電成功！6秒滿電出發！』');
        playerController.nitroTimer = 8.0;
        playerController.isNitro = true;
        playerController.tireBoostTimer = 25.0;
        playerController.isTireBoosted = true;
        this.triggerCombo('【信義101智慧換電】6秒滿電出發！NITRO MAX！', 1000);
        const tb = setTimeout(() => { this.batterySwapped = false; }, 12000);
        tb?.unref?.();
      } else if (dist101 > 18) {
        this.batterySwapped = false;
      }
    }

    // 3. Dadaocheng Wharf Extreme Ramp Jump & Blue Highway Ferry (大稻埕碼頭水岸飛車躍江與藍色公路渡輪)
    const wharf = this.scene.getObjectByName('dadaochengWharfMarket');
    if (wharf) {
      const radar = wharf.getObjectByName('ferryRadar');
      if (radar) {
        radar.rotation.y += dt * 3.8;
      }

      const distWharf = Math.hypot(playerPos.x - (-216.5), playerPos.z - (-5.5));
      if (distWharf < 3.8 && playerSpeed > 24 && !this.wharfJumpTriggered && !playerController.isCrashed) {
        this.wharfJumpTriggered = true;
        playerController.launchJump?.(8.5);
        this.sound?.playFerryHorn?.();
        this.sound?.playJump?.();
        this.triggerCombo('【大稻埕碼頭飛車躍江！】藍色公路極限特技！', 1200);
        this.sound?.speak?.('大稻埕碼頭群眾歡呼：『太神啦！飛躍淡水河！』');
        const tw = setTimeout(() => { this.wharfJumpTriggered = false; }, 8000);
        tw?.unref?.();
      } else if (distWharf > 20) {
        this.wharfJumpTriggered = false;
      }
    }

    // 4. Songshan Ciyou Temple Celestial Incense Cauldron & Mazu Divine Blessing (松山慈祐宮天公青銅香爐與媽祖護身符)
    const ciyou = this.scene.getObjectByName('ciyouTemplePalace');
    if (ciyou) {
      const cauldron = ciyou.getObjectByName('celestialIncenseCauldron');
      if (cauldron && cauldron.userData.smokePuffs) {
        cauldron.userData.smokePuffs.forEach(sm => {
          sm.position.y += (sm.userData.speed || 0.6) * dt;
          if (sm.position.y > (sm.userData.maxHeight || 2.8)) {
            sm.position.y = sm.userData.baseHeight || 1.1;
          }
          sm.scale.setScalar(0.6 + (sm.position.y / 2.8) * 0.9);
          if (sm.material) sm.material.opacity = Math.max(0, 0.4 * (1 - sm.position.y / 2.8));
        });
      }

    }
    // The trigger must not depend on finding the model: the landmark meshes are merged into the
    // static street batches in the game, so the named object only exists in tests.
    {
      const distCiyou = Math.hypot(playerPos.x - CIYOU_TEMPLE.blessX, playerPos.z - CIYOU_TEMPLE.blessZ);
      if (distCiyou < 4.8 && !playerController.hasMazuShield && !this.ciyouBlessAwarded && !playerController.isCrashed) {
        this.ciyouBlessAwarded = true;
        playerController.hasMazuShield = true;
        this.sound?.playTempleGong?.();
        this.sound?.speak?.('松山慈祐宮天上聖母：『賜汝過爐平安符，逢凶化吉！』');
        this.triggerCombo('【松山慈祐宮媽祖庇佑】行車平安！獲得過爐平安符！', 1000);
        const tc = setTimeout(() => { this.ciyouBlessAwarded = false; }, 18000);
        tc?.unref?.();
      } else if (distCiyou > 25) {
        this.ciyouBlessAwarded = false;
      }
    }

    // 23. Update Pink Supercar Mazu Procession (大甲/白沙屯媽祖「粉紅超跑」神轎隊伍)
    this.pinkSupercars.forEach(mazu => {
      mazu.swayTimer += dt * 5.0;
      const mazuHeading = this.rideAlong(mazu, mazu.pos, mazu.speed * dt, { base: mazu.baseX, offset: Math.sin(mazu.swayTimer) * (mazu.rail ? 0.9 : 1.8) });
      mazu.mesh.position.copy(mazu.pos);
      mazu.mesh.rotation.y = mazuHeading + Math.sin(mazu.swayTimer) * 0.22;
      if (mazu.halo) mazu.halo.rotation.z += dt * 3.5;

      const dist = mazu.pos.distanceTo(playerPos);
      if (dist < 26) {
        mazu.gongTimer -= dt;
        if (mazu.gongTimer <= 0) {
          mazu.gongTimer = 3.6;
          this.sound?.playGongDrum();
        }
      }

      // Player threads through or passes under palanquin (鑽轎底神明加持)
      if (!mazu.dodgeAwarded && dist < 2.8 && playerSpeed > 10 && !playerController.isCrashed) {
        mazu.dodgeAwarded = true;
        this.triggerCombo('【粉紅超跑神力加持】媽祖保庇大吉！', 1500);
        this.sound?.speak('白沙屯媽祖保庇！鑽轎底大吉大利！');
        if (this.onBobaHeal) this.onBobaHeal();
        setTimeout(() => { mazu.dodgeAwarded = false; }, 10000);
      }
    });

    // 24. Two-Stage Hook Turn Waiting Boxes & Smart Enforcement (機慢車兩段式左轉判定 + 待轉大富翁甩尾)
    if (hookTurnBoxes && hookTurnBoxes.length > 0) {
      hookTurnBoxes.forEach(box => {
        const dx = playerPos.x - box.x;
        const dz = playerPos.z - box.z;
        const inBox = (dx * dx + dz * dz) < (box.radius * box.radius);

        if (inBox) {
          if (!box.completed && (playerController.isPowerSliding || (Math.abs(playerController.yawRate || 0) > 1.25 && playerSpeed > 12))) {
            box.completed = true;
            box.dwellTimer = 0;
            playerController.apexBoostTimer = Math.max(playerController.apexBoostTimer || 0, 1.6);
            playerController.isApexBoosting = true;
            playerController.triggerSlipstreamBoost?.(1.6);
            this.triggerCombo('🔄 待轉大富翁・待轉格極限甩尾！', 1100);
            this.sound?.playCelebrationChime?.();
            this.sound?.speak('待轉大富翁極限甩尾！完美入格彈射！');
            setTimeout(() => { box.completed = false; box.dwellTimer = 0; }, 15000).unref?.();
          } else if (playerSpeed < 6.5) {
            box.dwellTimer = (box.dwellTimer || 0) + dt;
            if (box.dwellTimer >= 0.35 && !box.completed) {
              box.completed = true;
              playerController.triggerSlipstreamBoost?.(1.4);
              this.triggerCombo('【乖寶寶兩段式待轉】守法模範生！', 600);
              this.sound?.playTone(880, 0.2, 'triangle', 0.25);
              setTimeout(() => this.sound?.playTone(1174.66, 0.35, 'triangle', 0.3), 150).unref?.();
              this.sound?.speak('兩段式待轉！守法第一名！起步加速！');
              setTimeout(() => { box.completed = false; box.dwellTimer = 0; }, 15000).unref?.();
            }
          } else {
            box.dwellTimer = 0;
          }
        } else {
          box.dwellTimer = 0;
        }
      });
    }

    // Smart Camera Left Turn Violation Detection
    this.intersectionCheckers.forEach(inter => {
      inter.timer = Math.max(0, inter.timer - dt);
      const inInterZ = Math.abs(playerPos.z - inter.z) < 7.5;
      const inCenterLane = Math.abs(playerPos.x) < 4.2;
      if (!inInterZ) inter.entryHeading = null;
      else if (inter.entryHeading == null) inter.entryHeading = playerController.heading;

      if (inInterZ && inCenterLane && playerSpeed > 22 && !playerController.isCrashed && inter.timer <= 0) {
        // Cutting hard left without using hook turn box. It has to be a real turn: the
        // heading swung left by 35 degrees or more since entering the junction. Tapping
        // left to change lanes on the way straight through used to be fined.
        const swing = Math.atan2(Math.sin(playerController.heading - inter.entryHeading), Math.cos(playerController.heading - inter.entryHeading));
        const turningLeft = Math.abs(Math.cos(inter.entryHeading)) > 0.7 && swing > 0.6;
        if (turningLeft && countyId !== 'KAOHSIUNG') {
          const hasBoxCompleted = hookTurnBoxes?.some(b => b.interZ === inter.z && b.completed);
          if (!hasBoxCompleted) {
            inter.timer = 8.0;
            if (playerController.isPlateHidden) {
              this.triggerCombo('【極限鬼切免待轉・翹孤輪遮牌】！', 1200);
              this.sound?.speak('哇哈哈！照不到大牌啦！');
            } else {
              if (this.onScreenFlash) this.onScreenFlash();
              if (this.onFineEvent) this.onFineEvent('【科技執法：未依兩段式左轉】', 300);
              this.addWantedHeat(1);
              this.sound?.playCrash();
              this.sound?.speak('逼逼！未兩段式左轉！開單！');
            }
          }
        }
      }
    });

    // 26. Update Giant Road Puddles (暴雨深水坑 - 乘風破浪水花秀)
    this.puddles.forEach(p => {
      const dx = playerPos.x - p.pos.x;
      const dz = playerPos.z - p.pos.z;
      const dist2D = Math.sqrt(dx * dx + dz * dz);

      if (dist2D < p.radius) {
        if (playerSpeed > 24 && !p.splashed) {
          p.splashed = true;
          this.sound?.playWaterSplash();
          if (this.onPuddleSplash) this.onPuddleSplash();
          this.triggerCombo('【暴雨乘風破浪水花秀！】', 600);
          playerController.bumpJolt = Math.max(playerController.bumpJolt, 0.35);
        }
      } else if (dist2D > 6.0) {
        p.splashed = false;
      }
    });

    // 27. Update Crosswalk Pedestrians (行人地獄斑馬線行人系統)
    this.pedestrians.forEach(p => {
      // 1. Leg and Arm Walking Animation
      const ud = p.mesh.userData;
      if (ud && ud.leftLeg && ud.rightLeg) {
        if (!p.waiting) ud.walkPhase += dt * p.speed * 4.2;
        ud.leftLeg.rotation.x = Math.sin(ud.walkPhase) * 0.42;
        ud.rightLeg.rotation.x = -Math.sin(ud.walkPhase) * 0.42;
        if (p.waveTimer <= 0 && ud.leftArm && ud.rightArm) {
          const held = ud.heldArms || [];
          if (!held.includes(ud.leftArm)) ud.leftArm.rotation.x = -Math.sin(ud.walkPhase) * 0.32;
          if (!held.includes(ud.rightArm)) ud.rightArm.rotation.x = Math.sin(ud.walkPhase) * 0.32;
        }
      }

      // Waving animation when yielded to
      if (p.waveTimer > 0) {
        p.waveTimer -= dt;
        const arm = ud && (ud.waveArm || ud.rightArm);
        if (arm) {
          const side = arm === ud.leftArm ? -1 : 1;
          if (!arm.userData.rest) arm.userData.rest = { x: arm.rotation.x, z: arm.rotation.z };
          arm.rotation.x = 0;
          arm.rotation.z = side * (1.1 + Math.sin(Date.now() * 0.015) * 0.25);
          if (p.waveTimer <= 0) {
            // Lower the arm back to where it was (holding the parasol, cart, etc.).
            arm.rotation.x = arm.userData.rest.x;
            arm.rotation.z = arm.userData.rest.z;
          }
        }
      }

      // 2. Crosswalk walking movement across road
      // At a signalled junction they wait on the kerb and only set off while the
      // avenue has a red with time to get across; a green avenue is a clear road.
      if (p.signal === undefined) {
        p.signal = this.trafficSignals.find(s => Math.abs(s.interZ - p.crossZ) < 12) || null;
      }
      const sig = p.signal;
      if (p.waiting) {
        if (!sig || (sig.state === 'RED' && sig.timer > 10)) p.waiting = false;
      } else {
        p.pos.x += p.dir * p.speed * dt;
      }
      if (p.pos.x > 5.2 && p.dir === 1) {
        p.dir = -1;
        p.mesh.rotation.y = -Math.PI / 2;
        if (sig) { p.waiting = true; p.pos.x = 6.1; }
      } else if (p.pos.x < -5.2 && p.dir === -1) {
        p.dir = 1;
        p.mesh.rotation.y = Math.PI / 2;
        if (sig) { p.waiting = true; p.pos.x = -6.1; }
      }

      const dist = p.pos.distanceTo(playerPos);

      // Hit pedestrian collision. One hit is one crash and one fine: this used to
      // fire every frame while touching, stacking fines and emptying the cargo.
      if (p.hitCooldown > 0) p.hitCooldown -= dt;
      if (dist < 1.15 && !(p.hitCooldown > 0) && !playerController.isCrashed) {
        p.hitCooldown = 4;
        playerController.triggerCrash(10);
        this.sound?.playCrash();
        this.sound?.speak('哎唷喂呀！撞到路人了！');
        if (this.onFineEvent) {
          this.onFineEvent('【重大交通違規：衝撞斑馬線行人！】', 2000);
        }
        this.addWantedHeat(2);
      }

      // Failing to yield (科技執法：未停讓行人)
      if (!p.fineAwarded && !p.waiting && dist < 3.0 && playerSpeed > 18 && !playerController.isCrashed) {
        p.fineAwarded = true;
        this.sound?.playPoliceWhistle();
        if (this.onScreenFlash) this.onScreenFlash();
        if (this.onFineEvent) {
          this.onFineEvent('【科技執法：未停讓行人穿越道行人】', 1200);
        }
        this.sound?.speak('逼逼！未禮讓行人！開單一千二！');
        this.addWantedHeat(1);
        setTimeout(() => { p.fineAwarded = false; }, 8000);
      }

      // Yielding to pedestrian bonus (禮讓行人楷模)
      if (!p.yieldAwarded && !p.waiting && dist < 4.2 && dist > 1.35 && playerSpeed < 4.5 && !playerController.isCrashed) {
        p.yieldAwarded = true;
        p.waveTimer = 3.5;
        this.triggerCombo('【禮讓行人楷模】行人親切揮手致意！', 800);
        this.sound?.playCelebrationChime();
        this.sound?.speak('謝謝帥哥！禮讓行人守法第一名！');
        setTimeout(() => { p.yieldAwarded = false; }, 14000);
      }
    });

    // 28. Update High-Speed Police Pursuit Cruiser (高速巡邏警車追捕)
    if (this.pursuitActive && this.pursuitCruiser) {
      // Strobe flashing
      const ud = this.pursuitCruiser.userData;
      if (ud) {
        ud.strobeTimer = (ud.strobeTimer || 0) + dt;
        const strobeState = Math.floor(ud.strobeTimer * 12) % 2 === 0;
        if (ud.lightbarRed) ud.lightbarRed.visible = strobeState;
        if (ud.lightbarBlue) ud.lightbarBlue.visible = !strobeState;
      }

      const targetSpeed = Math.min(27, Math.abs(playerController.speed) + 4.0);
      this.pursuitSpeed = THREE.MathUtils.lerp(this.pursuitSpeed, targetSpeed, dt * 2.0);
      let dist, offRoad;
      if (this.realChase) {
        // Real streets: follow the street route to the rider.
        const c = this.realChase.update(dt, { x: playerPos.x, z: playerPos.z }, this.pursuitSpeed);
        this.pursuitPos.set(c.x, 0, c.z);
        this.pursuitCruiser.position.copy(this.pursuitPos);
        this.pursuitCruiser.rotation.y = c.heading;
        dist = c.dist;
        // Cutting across pavements and parks, or getting a long way ahead by street, shakes it off.
        offRoad = !this.realChase.isRoad(playerPos.x, playerPos.z) || c.route > 90;
      } else {
        // Steering towards player X
        this.pursuitPos.x = THREE.MathUtils.lerp(this.pursuitPos.x, THREE.MathUtils.clamp(playerPos.x, -5.5, 5.5), dt * 3.5);

        // Accelerate towards player Z
        const toPlayer = playerPos.clone().sub(this.pursuitPos);
        dist = toPlayer.length();
        const dirZ = Math.sign(toPlayer.z || 1);
        this.pursuitPos.z += dirZ * this.pursuitSpeed * dt;

        this.pursuitCruiser.position.copy(this.pursuitPos);
        this.pursuitCruiser.rotation.y = dirZ > 0 ? 0 : Math.PI;
        offRoad = Math.abs(playerPos.x) > 5.8;
      }

      // Pulled over as told: a small ticket instead of being rammed.
      if (dist < 7 && Math.abs(playerSpeed) < 5 && !playerController.isCrashed) {
        this.sound?.speak('有配合受檢，這次開單三百，下次小心騎！');
        if (this.onFineEvent) this.onFineEvent('【配合攔檢】靠邊停車受檢', 300);
        this.wantedHeat = 0;
        this.stopPursuit();
      } else if (dist < 2.5) {
        // Interception / Ramming
        playerController.triggerCrash(15);
        this.sound?.speak('下車受檢！拒檢現行犯逮捕！');
        if (this.onFineEvent) {
          this.onFineEvent('【拒檢衝撞警察局巡邏車】', 1500);
        }
        this.pursuitOutcome = 'caught';
        this.wantedHeat = 0;
        this.stopPursuit();
      }

      // Losing police pursuit (Evading through sidewalks/gutters, high speed escape, or wheelie)
      const onSidewalkOrGutter = offRoad;
      const isEvading = dist > 44 || onSidewalkOrGutter || playerController.isPlateHidden;
      if (isEvading) {
        this.pursuitLoseSightTimer += dt;
        if (this.pursuitLoseSightTimer > 4.5) {
          this.triggerCombo('【神級甩尾擺脫警方圍捕！】條子吃灰！', 1500);
          this.sound?.speak('甩掉條子了！技術真好！');
          this.pursuitOutcome = 'escaped';
          this.wantedHeat = 0;
          this.stopPursuit();
        }
      } else {
        this.pursuitLoseSightTimer = Math.max(0, this.pursuitLoseSightTimer - dt * 0.5);
      }
    }

    // 29. Update Tainan Roundabout Visibility & Mobius Maze Glitch
    const isTainan = countyId === 'TAINAN';
    if (this.tainanRoundabout) {
      this.tainanRoundabout.visible = isTainan;
    }

    if (isTainan) {
      const distToRoundabout = Math.sqrt(playerPos.x * playerPos.x + playerPos.z * playerPos.z);
      if (distToRoundabout < 9.5) {
        this.roundaboutTimer += dt;
        // Cutting out of roundabout
        const cuttingOut = Math.abs(playerPos.x) > 6.0 || Math.abs(playerPos.z) > 7.0;
        if (!this.roundaboutAwarded && this.roundaboutTimer > 2.5 && this.roundaboutTimer < 10.0 && playerSpeed > 22 && cuttingOut) {
          this.roundaboutAwarded = true;
          this.triggerCombo('【圓環車神突破八卦陣！】順利切出！', 1000);
          this.sound?.speak('厲害！東門圓環完全沒迷路！');
          setTimeout(() => { this.roundaboutAwarded = false; this.roundaboutTimer = 0; }, 14000);
        } else if (this.roundaboutTimer >= 10.0 && !this.roundaboutAwarded) {
          this.roundaboutAwarded = true;
          this.sound?.speak('慘了！陷入台南東門圓環多重宇宙！轉不出來啦！');
          if (this.onFineEvent) {
            this.onFineEvent('【台南圓環莫比烏斯迷路】 - 迷航耽擱！', 300);
          }
          setTimeout(() => { this.roundaboutAwarded = false; this.roundaboutTimer = 0; }, 14000);
        }
      } else {
        if (this.roundaboutTimer > 0 && !this.roundaboutAwarded) {
          this.roundaboutTimer = 0;
        }
      }
    }

    // 30. Update 99s Countdown Traffic Signals (紅綠燈倒數與起步偷跑彈射)
    this.trafficSignals.forEach(sig => {
      sig.timer -= dt;
      if (sig.timer <= 0) {
        if (sig.state === 'RED') {
          sig.state = 'GREEN';
          sig.timer = 22.0;
          sig.jumpStartAwarded = false;
          sig.redLightFined = false;
        } else if (sig.state === 'GREEN') {
          sig.state = 'YELLOW';
          sig.timer = 3.5;
        } else {
          sig.state = 'RED';
          sig.timer = 35.0;
          sig.jumpStartAwarded = false;
          sig.redLightFined = false;
        }
      }

      if (sig.mesh.userData && sig.mesh.userData.updateSignal) {
        sig.mesh.userData.updateSignal(sig.timer, sig.state);
      }

      // Check player crossing stopline at intersection. The light governs the avenue:
      // a rider crossing it on the side street has their own green and is not judged.
      const alongAvenue = Math.abs(Math.cos(playerController.heading)) > 0.7;
      const inStopZone = alongAvenue && Math.abs(playerPos.z - sig.interZ) < 5.5 && Math.abs(playerPos.x) < 5.0;
      if (inStopZone && !playerController.isCrashed) {
        // Jump start bonus in last 3s of Red Light (偷跑彈射起步)
        if (sig.state === 'RED' && sig.timer <= 3.0 && sig.timer > 0.2) {
          if (!sig.jumpStartAwarded && playerSpeed > 14 && playerController.throttleInput > 0) {
            sig.jumpStartAwarded = true;
            this.triggerCombo('【紅綠燈起步偷跑彈射！】起步神速！', 600);
            this.sound?.playCelebrationChime();
            this.sound?.speak('綠燈起步偷跑！這很台灣！');
          }
        }
        // Red light violation running straight through while Red has > 5s left
        else if (sig.state === 'RED' && sig.timer > 5.0 && !sig.redLightFined) {
          if (playerSpeed > 24) {
            sig.redLightFined = true;
            if (playerController.isPlateHidden) {
              this.triggerCombo('【極限狂飆闖紅燈・翹孤輪遮牌】！', 1500);
              this.sound?.speak('哇哈哈！照不到大牌啦！');
            } else {
              this.sound?.playCameraShutter();
              this.sound?.playPoliceWhistle();
              if (this.onScreenFlash) this.onScreenFlash();
              if (this.onFineEvent) {
                this.onFineEvent('【科技執法：闖紅燈重大違規！】', 1800);
              }
              this.sound?.speak('逼逼！紅燈硬闖！開單一千八！');
              this.addWantedHeat(2);
            }
          }
        }
      }
    });

    // 31. Update Roadside Banquet (流水席紅圓桌與棚架鑽縫)
    this.banquets.forEach(banquet => {
      const bPos = banquet.pos;
      const dist = bPos.distanceTo(playerPos);

      // Narrow gap passing between banquet tent edge and center lane
      if (!banquet.dodgeAwarded && !banquet.crashAwarded) {
        const inGapZ = Math.abs(playerPos.z - bPos.z) < 3.2;
        const inGapX = playerPos.x > 0.4 && playerPos.x < 1.6;
        if (inGapZ && inGapX && playerSpeed > 22) {
          banquet.dodgeAwarded = true;
          this.triggerCombo('【鑽流水席棚架車神！】極限穿梭！', 1200);
          this.sound?.speak('水啦！外送員身手矯健！');
          setTimeout(() => { banquet.dodgeAwarded = false; }, 12000);
        }
      }

      // Crash into banquet tables
      if (!banquet.crashAwarded && dist < 2.5 && !playerController.isCrashed) {
        banquet.crashAwarded = true;
        this.sound?.playDishesClatter();
        this.sound?.speak('我的龍蝦冷盤跟紅蟳米糕啊！');
        if (banquet.mesh.userData && banquet.mesh.userData.scatterProps) {
          banquet.mesh.userData.scatterProps();
        }
        playerController.triggerCrash(14);
        if (this.onFineEvent) {
          this.onFineEvent('【撞翻路邊辦桌流水席】賠償總鋪師 $400！', 400);
        }
        setTimeout(() => { banquet.crashAwarded = false; }, 15000);
      }
    });

    // 32. Update Taiwan Railway Level Crossing & Express Train (台鐵平交道自強號循環)
    if (this.railwayCrossing && this.expressTrain) {
      this.railwayTimer -= dt;

      if (this.railwayState === 'IDLE') {
        this.railwayCrossing.userData.setBarrierProgress(1.0); // open upright
        this.railwayCrossing.userData.updateFlashers(false, 0);
        this.expressTrain.visible = false;

        if (this.railwayTimer <= 0) {
          this.railwayState = 'LOWERING';
          this.railwayTimer = 4.5;
          this.railwayBellTimer = 0;
          this.railwayFlasherPhase = 0;
          this.railwayAwarded = false;
          this.railwayStopYieldAwarded = false;
          this.sound?.speak('叮咚！平交道警報響起！注意來車！');
        }
      } else if (this.railwayState === 'LOWERING') {
        const prog = Math.max(0, this.railwayTimer / 4.5);
        this.railwayCrossing.userData.setBarrierProgress(prog);

        // Flashing lights & bell sound
        this.railwayBellTimer += dt;
        if (this.railwayBellTimer > 0.45) {
          this.railwayBellTimer = 0;
          this.railwayFlasherPhase++;
          this.sound?.playLevelCrossingBell();
        }
        this.railwayCrossing.userData.updateFlashers(true, this.railwayFlasherPhase);

        // Check if player obediently stopped before the crossing
        const nearCrossingZ = Math.abs(playerPos.z - (-45)) < 5.0 && Math.abs(playerPos.z - (-45)) > 2.0;
        if (nearCrossingZ && playerSpeed < 4 && !this.railwayStopYieldAwarded) {
          this.railwayStopYieldAwarded = true;
          this.triggerCombo('【平交道停看聽楷模】安全第一！', 600);
        }

        if (this.railwayTimer <= 0) {
          this.railwayState = 'CROSSING';
          this.railwayTimer = 4.2;
          this.expressTrain.visible = true;
          this.trainX = -85.0;
          this.expressTrain.position.set(this.trainX, 0, -45);
          this.sound?.playTrainHorn();
        }
      } else if (this.railwayState === 'CROSSING') {
        this.railwayCrossing.userData.setBarrierProgress(0.0); // fully lowered horizontal

        // Keep flashers active
        this.railwayBellTimer += dt;
        if (this.railwayBellTimer > 0.45) {
          this.railwayBellTimer = 0;
          this.railwayFlasherPhase++;
        }
        this.railwayCrossing.userData.updateFlashers(true, this.railwayFlasherPhase);

        // Move train across tracks at ~115 km/h
        this.trainX += this.trainSpeed * dt;
        this.expressTrain.position.x = this.trainX;

        // Collision check: player on tracks while train is passing
        const inTrackZ = Math.abs(playerPos.z - (-45)) < 1.8;
        const trainBoxCollision = Math.abs(playerPos.x - this.trainX) < 13.0;

        if (inTrackZ && trainBoxCollision && !playerController.isCrashed) {
          playerController.triggerCrash(26);
          this.sound?.playTrainHorn();
          this.sound?.speak('慘遭自強號擦撞！超級大暴走！');
          if (this.onFineEvent) {
            this.onFineEvent('【強闖平交道遭火車衝撞】送醫重罰 $2000！', 2000);
          }
        }

        // Daring Close Call: player raced across right ahead of the train
        if (!this.railwayAwarded && inTrackZ && playerSpeed > 38 && (playerPos.x - this.trainX) > 13.0 && (playerPos.x - this.trainX) < 22.0) {
          this.railwayAwarded = true;
          this.triggerCombo('【平交道極限生死時速！】神速擦身！', 2000);
          this.sound?.speak('太狂了！搶在火車頭前十公分通過！');
        }

        if (this.railwayTimer <= 0 || this.trainX > 85.0) {
          this.railwayState = 'RAISING';
          this.railwayTimer = 3.0;
          this.expressTrain.visible = false;
        }
      } else if (this.railwayState === 'RAISING') {
        const prog = 1.0 - Math.max(0, this.railwayTimer / 3.0);
        this.railwayCrossing.userData.setBarrierProgress(prog);
        this.railwayCrossing.userData.updateFlashers(false, 0);

        if (this.railwayTimer <= 0) {
          this.railwayState = 'IDLE';
          this.railwayTimer = 35.0;
        }
      }
    }

    // 33. Tow Truck Patrol & Slipstream Drafting (交通大隊黃黑違規拖吊車)
    this.towTrucks.forEach(truck => {
      // Advance along lane
      truck.pos.z += truck.dirZ * truck.speed * dt;
      if (truck.dirZ < 0 && truck.pos.z < truck.minZ) {
        truck.dirZ = 1;
        truck.mesh.rotation.y = 0;
      } else if (truck.dirZ > 0 && truck.pos.z > truck.maxZ) {
        truck.dirZ = -1;
        truck.mesh.rotation.y = Math.PI;
      }

      // Alternating amber and blue strobe flash
      truck.strobeTimer += dt * 8;
      const isAmber = Math.floor(truck.strobeTimer) % 2 === 0;
      if (truck.strobeL) truck.strobeL.visible = isAmber;
      if (truck.strobeR) truck.strobeR.visible = !isAmber;

      // Drafting / Slipstream behind tow truck
      const dx = Math.abs(playerPos.x - truck.pos.x);
      // Behind truck vector relative to heading
      const behindDist = truck.dirZ < 0 ? (playerPos.z - truck.pos.z) : (truck.pos.z - playerPos.z);
      const isDraftZone = dx < 2.2 && behindDist > 1.0 && behindDist < 7.2;

      if (truck.cooldownTimer > 0) {
        truck.cooldownTimer -= dt;
      }

      if (isDraftZone && playerSpeed > 28 && !playerController.isCrashed) {
        truck.slipstreamTimer += dt;
        playerController.triggerSlipstreamBoost?.(1.2);

        if (truck.slipstreamTimer > 0.8 && !truck.slipstreamAwarded && truck.cooldownTimer <= 0) {
          truck.slipstreamAwarded = true;
          truck.cooldownTimer = 8.0;
          this.triggerCombo('【緊貼拖吊車極限破風】罰單追不上我！', 900);
          this.sound?.speak('跟緊拖吊車！全速破風！罰單追不上啦！');
        }
      } else {
        truck.slipstreamTimer = Math.max(0, truck.slipstreamTimer - dt * 2);
        if (truck.cooldownTimer <= 0) {
          truck.slipstreamAwarded = false;
        }
      }

      // Collision with tow truck chassis or towed scooter
      const truckDist = playerPos.distanceTo(truck.pos);
      if (truckDist < 2.2 && !playerController.isCrashed) {
        playerController.triggerCrash?.(14);
        this.sound?.playCrashThud?.();
      }
    });

    // 34. Road Construction Zone (工務段機械旗手人偶與交通錐陣)
    this.constructionZones.forEach(cz => {
      // Swing flagger dummy arm back and forth
      if (cz.flaggerArm) {
        cz.flaggerArm.rotation.z = Math.sin(Date.now() * 0.007) * 0.5;
      }

      // Wave/flash arrow LED trailer lights
      if (cz.arrowLeds && cz.arrowLeds.length > 0) {
        cz.arrowTimer += dt * 6;
        const step = Math.floor(cz.arrowTimer) % 3;
        cz.arrowLeds.forEach((led, i) => {
          led.visible = (i % 3 === step) || (step === 2);
        });
      }

      // Slalom cones check
      cz.cones.forEach(cone => {
        // Calculate world position
        const coneWorld = cone.position.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), cz.mesh.rotation.y).add(cz.pos);
        const d = playerPos.distanceTo(coneWorld);

        // Knockdown collision
        if (d < 0.65 && !cone.userData.knocked) {
          cone.userData.knocked = true;
          cone.rotation.x = (Math.random() > 0.5 ? 1 : -1) * 1.35;
          cone.rotation.z = (Math.random() - 0.5) * 1.2;
          cone.position.y = 0.08;
          this.sound?.playCrashThud?.();
        } else if (d >= 0.65 && d < 2.0 && playerSpeed > 18 && !cone.userData.knocked) {
          cz.slalomPassed.add(cone.name);
        }
      });

      // If player passed at least 4 cones cleanly without hitting them:
      if (cz.slalomPassed.size >= 4 && !cz.slalomAwarded) {
        cz.slalomAwarded = true;
        this.triggerCombo('【工務段神級繞錐！】道路施工極限閃避！', 850);
        this.sound?.speak('漂亮繞錐！工務段都佩服你！');
      }

      // Cone auto-reset when player is far away
      const czDist = playerPos.distanceTo(cz.pos);
      if (czDist > 45 && cz.slalomAwarded) {
        cz.slalomAwarded = false;
        cz.slalomPassed.clear();
        cz.cones.forEach(c => {
          c.userData.knocked = false;
          c.rotation.set(0, 0, 0);
          c.position.y = 0;
        });
      }
    });

    // 35. Betel Nut Glass Kiosk & Frozen Water Cooler (雙子星透明落地霓虹旗艦店與結冰水補給)
    this.glassBetelNutKiosks.forEach(k => {
      // Spin the roof neon fan wheel
      if (k.neonFan) {
        k.neonFan.rotation.z += dt * 4.5;
      }

      if (k.cooldownTimer > 0) {
        k.cooldownTimer -= dt;
      }

      const dist = playerPos.distanceTo(k.pos);
      // Drive-thru proximity trigger
      if (dist < 4.8 && k.cooldownTimer <= 0 && !playerController.isCrashed) {
        k.cooldownTimer = 16.0;
        playerController.triggerNitro?.(6.0);
        if (this.onBobaHeal) {
          this.onBobaHeal(25);
        }
        this.triggerCombo('【雙子星結冰水神級補給】透心涼！引擎瞬間冷卻超頻！', 750);
        this.sound?.speak('少年欸！雙子星結冰水拿去，催到底啦！');
      }
    });

    // 36. Update Night Market Street Cats (夜市大橘貓互動)
    this.streetCats.forEach(cat => {
      // Gentle tail twitch
      if (cat.tail) {
        cat.tail.rotation.z = Math.sin(Date.now() * 0.003) * 0.35;
      }

      if (cat.cooldown > 0) {
        cat.cooldown -= dt;
      }

      const dist = cat.pos.distanceTo(playerPos);
      if (dist < 4.2 && !playerController.isCrashed) {
        // Player honks horn gently to say hi to the cat!
        const isHonking = playerController.keys?.['h'] || playerController.hornPressed;
        if (isHonking && !cat.greetingAwarded && cat.cooldown <= 0) {
          cat.greetingAwarded = true;
          cat.cooldown = 12.0;
          this.sound?.playCatMeow?.();
          this.triggerCombo('【夜市萌貓親切招呼】被大橘貓投以崇拜眼神！', 450);
          this.sound?.speak?.('喵～！大橘貓祝你外送平安！');
        }
      } else if (dist > 25 && cat.cooldown <= 0) {
        cat.greetingAwarded = false;
      }
    });

    // 37. Update Taiwanese Yellow Garbage Trucks (黃色垃圾壓縮車巡迴與少女的祈禱)
    this.garbageTrucks.forEach(truck => {
      // Trucks from street records (and those on real-street rails) are driven by
      // the update further up; without a dirZ this loop turned their z into NaN.
      if (truck.dirZ === undefined) return;
      // Advance along lane
      truck.pos.z += truck.dirZ * truck.speed * dt;
      if (truck.dirZ < 0 && truck.pos.z < truck.minZ) {
        truck.dirZ = 1;
        truck.mesh.rotation.y = 0;
      } else if (truck.dirZ > 0 && truck.pos.z > truck.maxZ) {
        truck.dirZ = -1;
        truck.mesh.rotation.y = Math.PI;
      }

      // Amber warning strobes flash
      truck.strobeTimer += dt * 7;
      const isStrobeL = Math.floor(truck.strobeTimer) % 2 === 0;
      if (truck.strobeL) truck.strobeL.visible = isStrobeL;
      if (truck.strobeR) truck.strobeR.visible = !isStrobeL;

      if (truck.cooldown > 0) truck.cooldown -= dt;

      const dist = playerPos.distanceTo(truck.pos);

      // Distance-attenuated "A Maiden's Prayer" melody
      if (dist < 48) {
        truck.musicTimer += dt;
        if (truck.musicTimer > 2.6) {
          truck.musicTimer = 0;
          const volFactor = 1.0 - (dist / 48);
          if (this.sound?.playAt) this.sound.playAt(truck.pos, 'playGarbageTruckMelody', Math.sqrt(volFactor));
          else this.sound?.playGarbageTruckMelody?.(volFactor);
        }
      }

      // Drafting & chasing behind rear hopper
      const dx = Math.abs(playerPos.x - truck.pos.x);
      const behindDist = truck.dirZ < 0 ? (playerPos.z - truck.pos.z) : (truck.pos.z - playerPos.z);
      const inChaseZone = dx < 2.0 && behindDist > 0.8 && behindDist < 4.8;

      if (inChaseZone && playerSpeed > 26 && !playerController.isCrashed) {
        truck.chaseTimer += dt;
        if (truck.chaseTimer > 0.5 && !truck.chaseAwarded && truck.cooldown <= 0) {
          truck.chaseAwarded = true;
          truck.cooldown = 10.0;
          if (this.onBonusCash) this.onBonusCash(35);
          this.triggerCombo('【精準追垃圾車高手】少女的祈禱準時倒垃圾！', 520);
          this.sound?.speak?.('準時倒垃圾！資源回收環保小尖兵！');
        }
      } else {
        truck.chaseTimer = Math.max(0, truck.chaseTimer - dt * 2);
        if (truck.cooldown <= 0) truck.chaseAwarded = false;
      }

      // Honk greeting to sanitation crew
      const isHonking = playerController.keys?.['h'] || playerController.hornPressed;
      if (dist < 7.0 && isHonking && !truck.honkWaved && truck.cooldown <= 0 && !playerController.isCrashed) {
        truck.honkWaved = true;
        this.triggerCombo('【清潔隊員熱情揮手】辛勞環保英雄點頭致意！', 250);
        this.sound?.speak?.('辛苦啦！一起維護台北市容！');
      } else if (dist > 25 && truck.cooldown <= 0) {
        truck.honkWaved = false;
      }

      // Collision check
      if (dist < 2.3 && !playerController.isCrashed) {
        playerController.triggerCrash?.(13);
        this.sound?.playCrashThud?.();
      }
    });

    // 38. Update Dadaocheng Riverside Floodgate & Leap Ramp (防汛水門越堤飛躍)
    this.floodgates.forEach(fg => {
      // Flashing red clearance strobes
      fg.strobeTimer += dt * 4;
      const strobeOn = Math.floor(fg.strobeTimer) % 2 === 0;
      if (fg.strobeL) fg.strobeL.visible = strobeOn;
      if (fg.strobeR) fg.strobeR.visible = !strobeOn;

      if (fg.cooldown > 0) fg.cooldown -= dt;

      // Check ramp ascent area (approaching from Z: 0 to Z: 9)
      const dx = Math.abs(playerPos.x - fg.pos.x);
      const dz = playerPos.z - fg.pos.z;
      const inRampZone = dx < 2.8 && dz > 0 && dz < 9.5;

      if (inRampZone && playerSpeed > 45 && !fg.leapAwarded && fg.cooldown <= 0 && !playerController.isCrashed) {
        fg.leapAwarded = true;
        fg.cooldown = 6.0;
        playerController.launchJump?.(8.5);
        playerController.triggerNitro?.(6.0);
        this.triggerCombo('【水門極限越堤衝刺】老司機專用河濱密道！', 680);
        this.sound?.speak?.('大稻埕水門越堤起飛！老司機專屬河濱密道！');
      } else if (fg.pos.distanceTo(playerPos) > 30 && fg.cooldown <= 0) {
        fg.leapAwarded = false;
      }
    });

    // 39. Update Temple Plaza Pigeon Flocks (廣場群鴿驚飛物理與羽翼拍動)
    this.pigeonFlocks.forEach(flock => {
      if (flock.cooldown > 0) flock.cooldown -= dt;

      const dist = playerPos.distanceTo(flock.pos);
      const isHonking = playerController.keys?.['h'] || playerController.hornPressed;

      // Startle trigger by close proximity or horn blast
      if ((dist < 5.8 || (dist < 14.0 && isHonking)) && flock.state === 'idle' && flock.cooldown <= 0 && !playerController.isCrashed) {
        flock.state = 'startled';
        flock.scatterTimer = 0;
        flock.cooldown = 9.0;
        this.sound?.playPigeonFlutter?.();

        if (playerSpeed > 30 && !flock.comboAwarded) {
          flock.comboAwarded = true;
          this.triggerCombo('【廟埕百鴿齊飛】劃破天際極限穿梭！', 380);
          this.sound?.speak?.('水啦！群鴿齊飛！香火鼎盛！');
        }
      }

      if (flock.state === 'idle') {
        flock.pigeons.forEach(p => {
          p.mesh.position.y = 0;
          if (p.head) p.head.rotation.x = Math.sin(Date.now() * 0.005 + p.bobPhase) * 0.25;
          if (p.wingL) p.wingL.rotation.z = 0;
          if (p.wingR) p.wingR.rotation.z = 0;
        });
      } else if (flock.state === 'startled') {
        flock.scatterTimer += dt;
        const t = flock.scatterTimer;
        let alt = 0;
        if (t < 2.0) {
          alt = (t / 2.0) * 5.5;
        } else if (t < 5.5) {
          alt = 5.5 - (t - 2.0) * 0.4;
        } else if (t < 8.5) {
          alt = Math.max(0, 4.1 - ((t - 5.5) / 3.0) * 4.1);
        } else {
          flock.state = 'idle';
          flock.comboAwarded = false;
          alt = 0;
        }

        const flap = alt > 0.05 ? Math.sin(t * 26.0) * 0.75 : 0;
        flock.pigeons.forEach(p => {
          p.mesh.position.y = alt;
          p.mesh.position.x = p.basePos.x + Math.cos(p.flightAngle) * (alt * 0.45);
          p.mesh.position.z = p.basePos.z + Math.sin(p.flightAngle) * (alt * 0.45);
          if (p.wingL) p.wingL.rotation.z = flap;
          if (p.wingR) p.wingR.rotation.z = -flap;
        });
      }
    });

    // 40. Update Taiwan CPC Gas Stations (中油加油站進站加油與洗鏡片服務)
    this.gasStations.forEach(station => {
      if (station.cooldown > 0) station.cooldown -= dt;

      const dist = playerPos.distanceTo(station.pos);
      // Drive-in refueling threshold: within 4.5m of island and slow speed
      if (dist < 4.5 && playerSpeed < 14 && station.cooldown <= 0 && !playerController.isCrashed) {
        station.cooldown = 18.0;
        playerController.triggerNitro?.(7.0);
        if (this.onBobaHeal) this.onBobaHeal(30);
        if (this.onVisorClean) this.onVisorClean();
        this.sound?.playGasPumpBeep?.();
        this.sound?.playSqueegeeWipe?.();
        this.triggerCombo('【中油直營神級補給】加滿跳停！無鉛95催到底！', 650);
        this.sound?.speak?.('加滿跳停！統編不用！鏡片幫你擦乾淨了！');
      }
    });

    // 41. Update Arcade Corridors (老街騎樓柱列穿梭)
    this.arcadeCorridors.forEach(arcade => {
      if (arcade.cooldown > 0) arcade.cooldown -= dt;

      // Check if scooter is navigating the covered corridor
      const dx = Math.abs(playerPos.x - arcade.pos.x);
      const dz = Math.abs(playerPos.z - arcade.pos.z);
      const insideCorridor = dx < 1.2 && dz < 8.8;

      if (insideCorridor && playerSpeed > 22 && arcade.cooldown <= 0 && !playerController.isCrashed) {
        arcade.slalomProgress += dt;
        if (arcade.slalomProgress > 0.45 && !arcade.comboAwarded) {
          arcade.comboAwarded = true;
          arcade.cooldown = 12.0;
          this.triggerCombo('【騎樓迴廊極限穿梭】老司機專用騎樓密道！', 550);
          this.sound?.speak?.('神準穿梭騎樓！連阿公看了都鼓掌！');
        }
      } else if (!insideCorridor && arcade.cooldown <= 0) {
        arcade.slalomProgress = 0;
        arcade.comboAwarded = false;
      }
    });

    // 42. Update Traditional Breakfast Shops (永和豆漿大王與早餐店大冰奶)
    this.breakfastShops.forEach(shop => {
      if (shop.cooldown > 0) shop.cooldown -= dt;

      const dist = playerPos.distanceTo(shop.pos);
      if (dist < 4.2 && playerSpeed > 10 && shop.cooldown <= 0 && !playerController.isCrashed) {
        shop.cooldown = 15.0;
        playerController.triggerNitro?.(5.0);
        this.sound?.playDrinkSlurp?.();
        this.triggerCombo('【早餐店大冰奶超頻爆發】傳奇神力注入！油門灌到底！', 620);
        this.sound?.speak?.('老闆娘一杯大冰奶！喝完油門直接灌到底！');
      }
    });

    // 43. Update Night Market Pinball Stalls (夜市打彈珠遊戲攤)
    this.pinballStalls.forEach(stall => {
      if (stall.cooldown > 0) stall.cooldown -= dt;

      const dist = playerPos.distanceTo(stall.pos);
      const isHonking = playerController.keys?.['h'] || playerController.hornPressed;
      if (dist < 4.0 && (isHonking || playerSpeed < 20) && stall.cooldown <= 0 && !playerController.isCrashed) {
        stall.cooldown = 14.0;
        this.sound?.playPinballJackpot?.();
        if (this.onBonusCash) this.onBonusCash(50);
        this.triggerCombo('【夜市打彈珠神手連線】連中六排！通通有獎大滿貫！', 550);
        this.sound?.speak?.('中了啦！特獎烤香腸一條！再來一局！');
      }
    });

    // 44. Update Fresh Fruit Stalls & Watermelon Mountain Bumpers (青果行大西瓜山防撞彈跳)
    this.fruitStalls.forEach(fs => {
      if (fs.cooldown > 0) fs.cooldown -= dt;

      // Watermelon pyramid offset in world space
      const bumperLocal = new THREE.Vector3(0.9, 0, 1.6);   // the melon pile at the kerb edge of the stall
      const bumperWorld = bumperLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), fs.rotY).add(fs.pos);
      const bDist = playerPos.distanceTo(bumperWorld);

      // 2.4 m: the pile sits at the kerb now, so the right half of the kerb lane reaches it.
      if (bDist < 2.4 && playerSpeed > 15 && fs.cooldown <= 0 && !playerController.isCrashed) {
        fs.cooldown = 8.0;
        // Bouncy melon pad absorbs crash and spring-bounces scooter
        if (typeof playerController.speed === 'number') {
          playerController.speed = -playerController.speed * 0.65;
        }
        playerController.bumpJolt = 0.5;
        this.sound?.playMelonBounce?.();
        this.triggerCombo('【水果行西瓜堆神級彈跳】老字號青果行神救援！免摔車！', 480);
        this.sound?.speak?.('好險有西瓜堆緩衝！老字號青果行救你一命！');
      }
    });

    // 45. Update Traditional Barber Shops (傳統男子理髮與旋轉三色燈柱)
    this.barberShops.forEach(shop => {
      if (shop.pole) shop.pole.rotation.y += dt * 6.5;
      if (shop.cooldown > 0) shop.cooldown -= dt;
      const dist = playerPos.distanceTo(shop.pos);
      if (dist < 4.2 && playerSpeed > 25 && shop.cooldown <= 0 && !playerController.isCrashed) {
        shop.cooldown = 14.0;
        playerController.triggerNitro?.(4.0);
        this.sound?.playBarberBuzzer?.();
        this.triggerCombo('【純理髮超低風阻】平頭老司機！風阻極小化極速飆升！', 480);
        this.sound?.speak?.('平頭最霸氣！風阻極小化！油門催落去！');
      }
    });

    // 46. Update Street Corner Earth God Shrines (街角福德正神土地公廟與金爐)
    this.earthGodShrines.forEach(shrine => {
      if (shrine.cooldown > 0) shrine.cooldown -= dt;
      const dist = playerPos.distanceTo(shrine.pos);
      const isHonking = playerController.keys?.['h'] || playerController.hornPressed;
      if (dist < 4.5 && (playerSpeed < 14 || isHonking) && shrine.cooldown <= 0 && !playerController.isCrashed) {
        shrine.cooldown = 20.0;
        if (this.onBonusCash) this.onBonusCash(40);
        this.sound?.playTempleSingingBowl?.();
        this.triggerCombo('【路過土地公誠心參拜】在地伯公有保庇！小費大翻倍！', 550);
        this.sound?.speak?.('有拜有保庇！在地伯公保佑你外送發大財！');
      }
    });

    // 47. Update Uncle Sausage Charcoal Carts (香腸伯炭烤香腸與生大蒜)
    this.sausageCarts.forEach(cart => {
      if (cart.cooldown > 0) cart.cooldown -= dt;
      const dist = playerPos.distanceTo(cart.pos);
      if (dist < 4.0 && playerSpeed > 10 && cart.cooldown <= 0 && !playerController.isCrashed) {
        cart.cooldown = 14.0;
        playerController.triggerNitro?.(5.5);
        this.sound?.playSausageSizzle?.();
        this.triggerCombo('【香腸配生大蒜神級絕配】辛辣蒜香爆擊！引擎瞬間高轉爆發！', 600);
        this.sound?.speak?.('一口香腸一口生大蒜！台灣人最愛這一味啦！');
      }
    });

    // 48. Update Traditional Scooter Repair Shops (傳統機車行充氣大保養與排氣定檢)
    this.scooterRepairShops.forEach(shop => {
      if (shop.cooldown > 0) shop.cooldown -= dt;
      const dist = playerPos.distanceTo(shop.pos);
      if (dist < 4.2 && playerSpeed > 10 && shop.cooldown <= 0 && !playerController.isCrashed) {
        shop.cooldown = 18.0;
        playerController.isTireBoosted = true;
        playerController.tireBoostTimer = 15.0;
        playerController.tireWear = 0;
        playerController.durability = 1.0;
        this.sound?.playPneumaticWrench?.();
        this.triggerCombo('【傳統機車行專業大保養】輪胎打飽氣！排氣檢驗合格綠標！起步瞬間彈射！', 520);
        this.sound?.speak?.('老闆胎壓幫你打飽了！排氣定檢合格！催油門直接噴射！');
      }
    });

    // 49. Update Traditional Herbal Tea Shops (萬華青草巷百年草藥茶退火降星)
    this.herbalTeaShops.forEach(shop => {
      if (shop.cooldown > 0) shop.cooldown -= dt;
      const dist = playerPos.distanceTo(shop.pos);
      if (dist < 4.2 && shop.cooldown <= 0 && !playerController.isCrashed) {
        shop.cooldown = 18.0;
        if (this.wantedHeat > 0) {
          this.wantedHeat = Math.max(0, this.wantedHeat - 1);
          if (this.onWantedChange) this.onWantedChange(this.wantedHeat);
        }
        playerController.engineTemp = 0.2;
        this.sound?.playHerbalTeaPour?.();
        this.triggerCombo('【萬華青草巷降火百草茶】退火消暑神清氣爽！引擎低溫冷卻！通緝降星！', 500);
        this.sound?.speak?.('呼～好苦但是退火又降溫！通緝熱度直接歸零啦！');
      }
    });

    // 50. Update Scooter Waterfall Raincoat Vendors (暴雨雨衣阿姨雙拉鍊雨衣)
    this.raincoatVendors.forEach(stall => {
      if (stall.cooldown > 0) stall.cooldown -= dt;
      const dist = playerPos.distanceTo(stall.pos);
      if (dist < 4.0 && stall.cooldown <= 0 && !playerController.isCrashed) {
        stall.cooldown = 18.0;
        if (this.onVisorClean) this.onVisorClean();
        playerController.hasRaincoat = true;
        playerController.raincoatTimer = 25.0;
        this.sound?.playRaincoatRustle?.();
        this.triggerCombo('【黃色雙拉鍊一件式雨衣】暴雨剋星！全天候視線清晰免雨刷！', 550);
        this.sound?.speak?.('穿上阿姨的雙拉鍊小飛俠雨衣！颳風下雨完全沒在怕！');
      }
    });

    // 51. Update Chunghwa Post Green Delivery Scooters (中華郵政野狼綠色郵務車領航破風)
    this.postalScooters.forEach(scooter => {
      scooter.pos.z += scooter.dirZ * scooter.speed * dt;
      if (scooter.dirZ < 0 && scooter.pos.z < scooter.minZ) {
        scooter.dirZ = 1;
        scooter.mesh.rotation.y = 0;
      } else if (scooter.dirZ > 0 && scooter.pos.z > scooter.maxZ) {
        scooter.dirZ = -1;
        scooter.mesh.rotation.y = Math.PI;
      }

      if (scooter.cooldown > 0) scooter.cooldown -= dt;

      // Drafting & chasing behind postal scooter
      const dx = Math.abs(playerPos.x - scooter.pos.x);
      const behindDist = scooter.dirZ < 0 ? (playerPos.z - scooter.pos.z) : (scooter.pos.z - playerPos.z);
      const inChaseZone = dx < 1.8 && behindDist > 0.6 && behindDist < 4.2;

      if (inChaseZone && playerSpeed > 24 && scooter.cooldown <= 0 && !playerController.isCrashed) {
        scooter.cooldown = 14.0;
        playerController.triggerNitro?.(4.5);
        this.sound?.playPostmanWhistle?.();
        this.triggerCombo('【綠衣天使神級領航】中華郵政野狼大前輩破風！綠色奇蹟全速開道！', 580);
        this.sound?.speak?.('野狼大前輩帶路！中華郵政掛保證！跟緊破風啦！');
      }
    });

    // 52. Update Taiwan Wedding Procession Lead Cars (台灣迎娶禮車車隊與車頭彩帶)
    this.weddingCars.forEach(car => {
      car.pos.z += car.dirZ * car.speed * dt;
      if (car.dirZ < 0 && car.pos.z < car.minZ) {
        car.dirZ = 1;
        car.mesh.rotation.y = 0;
      } else if (car.dirZ > 0 && car.pos.z > car.maxZ) {
        car.dirZ = -1;
        car.mesh.rotation.y = Math.PI;
      }

      car.blinkTimer = (car.blinkTimer || 0) + dt * 4;
      if (car.cooldown > 0) car.cooldown -= dt;

      const dist = playerPos.distanceTo(car.pos);
      if (dist < 6.5 && car.cooldown <= 0 && !playerController.isCrashed) {
        car.cooldown = 16.0;
        if (this.onBonusCash) this.onBonusCash(50);
        this.sound?.playFirecrackers?.();
        this.triggerCombo('【喜從天降迎娶開路】沾沾新人大喜之氣！鞭炮洗禮狂飆發大財！', 660);
        this.sound?.speak?.('恭喜老爺賀喜夫人！迎娶車隊放排炮！送你大紅包一路發！');
      }
    });

    // 53. Update Taipower High-Altitude Bucket Trucks (台電高空昇降作業車與斜坡跳台)
    this.taipowerBucketTrucks.forEach(truck => {
      if (truck.cooldown > 0) truck.cooldown -= dt;
      if (truck.strobe) {
        truck.strobe.visible = Math.floor(Date.now() / 150) % 2 === 0;
      }

      const rampLocal = new THREE.Vector3(-1.8, 0.2, 0);
      const rampWorld = rampLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), truck.rotY).add(truck.pos);
      const dist = playerPos.distanceTo(rampWorld);

      if (dist < 2.8 && playerSpeed > 28 && truck.cooldown <= 0 && !playerController.isCrashed) {
        truck.cooldown = 12.0;
        if (typeof playerController.jumpVel === 'number') playerController.jumpVel = 9.5;
        if (typeof playerController.isAirborne !== 'undefined') playerController.isAirborne = true;
        playerController.triggerNitro?.(3.0);
        this.sound?.playElectricArc?.();
        this.triggerCombo('【台電高空雲梯極限飛越】避開高壓電弧！離地騰空大迴旋！', 620);
        this.sound?.speak?.('台電維修斜坡大彈跳！高空飛越超刺激！');
      }
    });

    // 54. Update Taipei Metro MRT Elevated Viaduct & Commuter Train Flyby (台北捷運高架橋與電聯車穿梭)
    this.mrtViaducts.forEach(viaduct => {
      if (viaduct.train) {
        // Shuttle between the buffer stops, waiting a moment at each end.
        const end = viaduct.trackEnd || 60;
        if (viaduct.dwell > 0) viaduct.dwell -= dt;
        else {
          viaduct.train.position.x += (viaduct.trainDir || 1) * 22 * dt;
          if (Math.abs(viaduct.train.position.x) >= end) {
            viaduct.train.position.x = Math.sign(viaduct.train.position.x) * end;
            viaduct.trainDir = -Math.sign(viaduct.train.position.x);
            viaduct.dwell = 6;
          }
        }
      }
      if (viaduct.cooldown > 0) viaduct.cooldown -= dt;
      const distUnder = Math.hypot(playerPos.x - viaduct.pos.x, playerPos.z - viaduct.pos.z);
      if (distUnder < 12.0 && playerSpeed > 25 && viaduct.cooldown <= 0 && !playerController.isCrashed) {
        viaduct.cooldown = 15.0;
        playerController.triggerNitro?.(5.0);
        this.sound?.playMrtChime?.();
        this.triggerCombo('【捷運高架音速共振】捷運列車呼嘯過頂！重低音引擎共鳴超頻爆發！', 680);
        this.sound?.speak?.('捷運進站！列車呼嘯過頂！音速共振全速超頻！');
      }
    });

    // 55. Update Night Market BBQ Corn Stalls (夜市石頭炭烤珍珠玉米攤與沙茶醬刷)
    this.bbqCornStalls.forEach(stall => {
      if (stall.rotisserie) stall.rotisserie.rotation.x += dt * 3.5;
      if (stall.cooldown > 0) stall.cooldown -= dt;
      const dist = playerPos.distanceTo(stall.pos);
      if (dist < 4.2 && stall.cooldown <= 0 && !playerController.isCrashed) {
        stall.cooldown = 16.0;
        if (this.onBonusCash) this.onBonusCash(35);
        this.sound?.playBbqCornSizzle?.();
        this.triggerCombo('【夜市石頭碳烤玉米】古早味獨門沙茶醬刷滿！香氣四溢能量爆發！', 540);
        this.sound?.speak?.('現烤珍珠玉米出爐！沙茶醬刷滿！吃飽再出發！');
      }
    });

    // 56. Update Traditional Sugarcane Juice Carts (現榨白玉甘蔗原汁雙鋼輪攤車)
    this.sugarCaneCarts.forEach(cart => {
      if (cart.gears) cart.gears.rotation.z += dt * 5.0;
      if (cart.cooldown > 0) cart.cooldown -= dt;
      const dist = playerPos.distanceTo(cart.pos);
      if (dist < 4.0 && cart.cooldown <= 0 && !playerController.isCrashed) {
        cart.cooldown = 16.0;
        playerController.engineTemp = 0.1;
        playerController.stability = 1.0;
        this.sound?.playSugarCanePress?.();
        this.triggerCombo('【現榨白玉甘蔗原汁】香甜沁涼生津解渴！引擎低溫超頻持久續航！', 500);
        this.sound?.speak?.('白玉甘蔗原汁好喝退火！引擎瞬間冷卻超順暢！');
      }
    });

    // 57. Update Tamsui Lover's Bridge (淡水漁人碼頭情人橋)
    this.tamsuiBridges.forEach(bridge => {
      if (bridge.beacon) bridge.beacon.rotation.y += dt * 2.5;
      if (bridge.cooldown > 0) bridge.cooldown -= dt;
      const dist = playerPos.distanceTo(bridge.pos);
      if (dist < 12.0 && bridge.cooldown <= 0 && !playerController.isCrashed) {
        bridge.cooldown = 18.0;
        playerController.engineTemp = 0;
        playerController.speed = Math.max(playerController.speed, 22.0);
        this.sound?.playTamsuiSeaBreeze?.();
        this.triggerCombo('【淡水情人橋海風巡航】夕陽餘暉海風吹拂！引擎降溫重置全速滑行！', 580);
        this.sound?.speak?.('淡水海風好舒服！引擎瞬間降溫！全速滑行！');
        this.achievements?.unlock?.('TAMSUI_BREEZE_CRUISE');
      }
    });

    // 58. Update Shilin Night Market Archway & Fried Chicken Stall (士林夜市牌樓與豪大大雞排攤)
    this.shilinArchways.forEach(arch => {
      if (arch.cutletRack) arch.cutletRack.rotation.z = Math.sin(Date.now() * 0.005) * 0.08;
      if (arch.cooldown > 0) arch.cooldown -= dt;
      // Riding through the gateway, in either lane, passes the cart's fryer smoke.
      const dist = Math.hypot(playerPos.x - arch.pos.x, playerPos.z - arch.pos.z);
      if (dist < 6.5 && arch.cooldown <= 0 && !playerController.isCrashed) {
        arch.cooldown = 16.0;
        playerController.speed = Math.min(38.0, playerController.speed + 8.5);
        this.sound?.playCrispyChickenSizzle?.();
        this.triggerCombo('【士林豪大大香酥雞排】現炸金黃酥脆噴香！特調胡椒鹽極速狂飆！', 620);
        this.sound?.speak?.('現炸豪大大雞排超大片！外酥內嫩噴香狂飆！');
        this.achievements?.unlock?.('SHILIN_CRISPY_CHICKEN');
      }
    });

    // 59. Update Maokong Gondola Teahouse (木柵貓空鐵觀音觀景茶坊與高空纜車)
    this.maokongTeaHouses.forEach(tea => {
      if (tea.cabin1) {
        tea.cabin1.position.z += dt * 1.8;
        if (tea.cabin1.position.z > 8.0) tea.cabin1.position.z = -8.0;
      }
      if (tea.cabin2) {
        tea.cabin2.position.z -= dt * 1.8;
        if (tea.cabin2.position.z < -8.0) tea.cabin2.position.z = 8.0;
      }
      if (tea.cooldown > 0) tea.cooldown -= dt;
      const dist = playerPos.distanceTo(tea.pos);
      if (dist < 5.5 && tea.cooldown <= 0 && !playerController.isCrashed) {
        tea.cooldown = 16.0;
        playerController.stability = 1.0;
        if (playerController.tireGrip) playerController.tireGrip = 1.25;
        this.sound?.playMaokongTeaPour?.();
        this.triggerCombo('【木柵貓空鐵觀音回甘】正欉深焙茶香入喉！提神專注攻克急彎！', 660);
        this.sound?.speak?.('貓空鐵觀音香濃回甘！思緒清晰壓車急彎不打滑！');
        this.achievements?.unlock?.('MAOKONG_TEA_DRIFT');
      }
    });

    // 60. Update Sanchong Floodway Bridge Flea Market (重新橋觀光跳蚤市場)
    this.sanchongMarkets.forEach(market => {
      if (market.bike) market.bike.rotation.y += dt * 0.15;
      if (market.cooldown > 0) market.cooldown -= dt;
      const dist = playerPos.distanceTo(market.pos);
      if (dist < 5.2 && market.cooldown <= 0 && !playerController.isCrashed) {
        market.cooldown = 18.0;
        this.sound?.playFleaMarketBicycleBell?.();
        this.triggerCombo('【重新橋觀光跳蚤市場】挖到絕版古董珍寶！復古阿公車滿載而歸！', 720);
        this.sound?.speak?.('重新橋跳蚤市場挖到寶物！古董阿公車大驚喜！');
        this.achievements?.unlock?.('SANCHONG_FLEA_TREASURE');
      }
    });

    // 61. Update Taipei Music Center (台北流行音樂中心幾何晶體館)
    this.musicCenters.forEach(tmc => {
      if (tmc.bars) {
        tmc.bars.children.forEach((b, idx) => {
          b.scale.y = 0.5 + Math.abs(Math.sin(Date.now() * 0.006 + idx * 0.7)) * 1.5;
        });
      }
      if (tmc.cooldown > 0) tmc.cooldown -= dt;
      const dist = playerPos.distanceTo(tmc.pos);
      if (dist < 8.5 && tmc.cooldown <= 0 && !playerController.isCrashed) {
        tmc.cooldown = 18.0;
        if (typeof playerController.triggerNitro === 'function') {
          playerController.triggerNitro(5.0);
        } else {
          playerController.speed = Math.max(playerController.speed, 30.0);
        }
        this.sound?.playTmcGuitarRiff?.();
        this.triggerCombo('【北流搖滾音樂祭】幾何晶體音波全開！電吉他重低音極限超頻！', 680);
        this.sound?.speak?.('北流搖滾現場！全頻低音超頻！電吉他破音狂飆！');
        this.achievements?.unlock?.('TMC_ROCK_LEGEND');
      }
    });

    // 62. Update Taipei Zoo Plaza & Formosan Bear (台北市立動物園廣場與台灣黑熊巨像)
    this.zooPlazas.forEach(zoo => {
      if (zoo.train) zoo.train.rotation.y = Math.sin(Date.now() * 0.003) * 0.05;
      if (zoo.cooldown > 0) zoo.cooldown -= dt;
      const dist = playerPos.distanceTo(zoo.pos);
      if (dist < 7.0 && zoo.cooldown <= 0 && !playerController.isCrashed) {
        zoo.cooldown = 18.0;
        playerController.stability = 1.0;
        if (playerController.sealDurability !== undefined) playerController.sealDurability = 1.0;
        this.sound?.playZooBearFanfare?.();
        this.triggerCombo('【動物園台灣黑熊元氣】巨像胸前金黃V字神力！元氣充沛車況全面修復！', 650);
        this.sound?.speak?.('台灣黑熊元氣加油！機車狀態全面修復！');
        this.achievements?.unlock?.('ZOO_BLACK_BEAR_BUDDY');
      }
    });

    // 63. Update Erchong Floodway Park (新北大都會親水公園與彩虹跳台)
    this.floodwayParks.forEach(park => {
      if (park.duck) park.duck.position.y = 0.6 + Math.sin(Date.now() * 0.004) * 0.12;
      if (park.turbine?.userData?.rotor) park.turbine.userData.rotor.rotation.z += dt * 3.0;
      if (park.cooldown > 0) park.cooldown -= dt;
      const dist = playerPos.distanceTo(park.pos);
      if (dist < 8.0 && park.cooldown <= 0 && !playerController.isCrashed) {
        park.cooldown = 18.0;
        playerController.speed = Math.max(playerController.speed, 32.0);
        if (playerController.jumpImpulse !== undefined) playerController.jumpImpulse = 4.5;
        this.sound?.playRainbowJumpWhoosh?.();
        this.triggerCombo('【二重疏洪道極限大騰空】彩虹跳台飛躍親水滯洪池！黃色小鴨為你歡呼！', 750);
        this.sound?.speak?.('二重疏洪道彩虹大跳台！極限大騰空！');
        this.achievements?.unlock?.('FLOODWAY_AIRTIME_KING');
      }
    });

    // 64. Update Nangang Software Park (南港軟體經貿園區與自動配送機器人)
    this.softwareParks.forEach(nangang => {
      if (nangang.lidar) nangang.lidar.rotation.y += dt * 8.0;
      if (nangang.cooldown > 0) nangang.cooldown -= dt;
      const dist = playerPos.distanceTo(nangang.pos);
      if (dist < 7.0 && nangang.cooldown <= 0 && !playerController.isCrashed) {
        nangang.cooldown = 18.0;
        playerController.engineTemp = Math.max(0, playerController.engineTemp - 0.4);
        this.sound?.playCyberScanPing?.();
        this.triggerCombo('【南港半導體科技超頻】矽晶園區AI無人車協同導航！最佳化路線算力爆表！', 700);
        this.sound?.speak?.('南港晶圓算力超頻！AI最佳化導航路徑！');
        this.achievements?.unlock?.('NANGANG_TECH_PIONEER');
      }
    });

    // 65. Update Taiwanese Double-Decker Tour Buses (台灣豪華遊覽車吸尾流)
    this.tourBuses.forEach(bus => {
      if (bus.dirX) {
        bus.pos.x += bus.dirX * bus.speed * dt;
        if (bus.pos.x > bus.maxX) { bus.dirX = -1; bus.mesh.rotation.y = -Math.PI / 2; }
        else if (bus.pos.x < bus.minX) { bus.dirX = 1; bus.mesh.rotation.y = Math.PI / 2; }
      } else if (bus.dirZ) {
        bus.pos.z += bus.dirZ * bus.speed * dt;
        if (bus.pos.z > bus.maxZ) { bus.dirZ = -1; bus.mesh.rotation.y = Math.PI; }
        else if (bus.pos.z < bus.minZ) { bus.dirZ = 1; bus.mesh.rotation.y = 0; }
      }
      if (bus.wheels) bus.wheels.forEach(w => { w.rotation.x += dt * bus.speed * 1.5; });
      if (bus.cooldown > 0) bus.cooldown -= dt;

      // Drafting Detection: Behind bus within 8.5m, lateral offset < 2.2m
      const toPlayer = playerPos.clone().sub(bus.pos);
      const forward = bus.dirX ? new THREE.Vector3(bus.dirX, 0, 0) : new THREE.Vector3(0, 0, bus.dirZ);
      const longitudinalDist = -toPlayer.dot(forward); // positive if player is behind
      const lateralDist = Math.abs(toPlayer.clone().projectOnPlane(forward).length());

      if (longitudinalDist > 0 && longitudinalDist < 8.5 && lateralDist < 2.2 && !playerController.isCrashed) {
        bus.draftTimer = (bus.draftTimer || 0) + dt;
        if (bus.draftTimer > 1.0 && bus.cooldown <= 0) {
          bus.cooldown = 14.0;
          bus.draftTimer = 0;
          if (typeof playerController.triggerSlipstreamBoost === 'function') {
            playerController.triggerSlipstreamBoost(3.2);
          } else {
            playerController.speed += 5.0;
          }
          this.sound?.playTourBusAirBrake?.();
          this.triggerCombo('【遊覽車極限吸尾流】大型豪華客車強烈真空帶！風阻驟降超頻狂飆！', 580);
          this.sound?.speak?.('進入遊覽車真空尾流帶！極速破風狂飆！');
          this.achievements?.unlock?.('TOUR_BUS_SLIPSTREAM');
        }
      } else {
        bus.draftTimer = Math.max(0, (bus.draftTimer || 0) - dt * 2.0);
      }
    });

    // 66. Update Mobile Fa-Cai Food Trucks (行動發財車・古早味土窯雞)
    this.faCaiTrucks.forEach(truck => {
      if (truck.cooldown > 0) truck.cooldown -= dt;
      const dist = playerPos.distanceTo(truck.pos);
      if (dist < 4.8 && truck.cooldown <= 0 && !playerController.isCrashed) {
        truck.cooldown = 18.0;
        playerController.engineTemp = 0.1;
        playerController.speed = Math.min(36.0, playerController.speed + 7.0);
        this.sound?.playFaCaiMegaphone?.();
        this.triggerCombo('【行動發財車土窯雞】熱氣蒸騰四物土窯全雞！香味撲鼻元氣大爆發！', 620);
        this.sound?.speak?.('土窯雞好吃的土窯雞出爐！吃飽喝足極速上路！');
        this.achievements?.unlock?.('FACAI_CHICKEN_FEAST');
      }
    });

    // 67. Update Guan Jiang Shou Divine Guardians (官將首出巡護法隊)
    this.guanJiangShous.forEach(ens => {
      if (ens.trident) ens.trident.rotation.z = Math.sin(Date.now() * 0.003) * 0.08;
      if (ens.featherFan) ens.featherFan.rotation.z = 0.2 + Math.sin(Date.now() * 0.004) * 0.12;
      if (ens.cooldown > 0) ens.cooldown -= dt;
      const dist = playerPos.distanceTo(ens.pos);
      const isHonking = playerController.keys?.['h'] || playerController.hornPressed;
      // The troupe stands in a lot 15 m off the street: 11 m lets a slow or honking pass in the kerb lane count.
      if (dist < 11 && (playerSpeed < 14 || isHonking) && ens.cooldown <= 0 && !playerController.isCrashed) {
        ens.cooldown = 24.0;
        playerController.divineWardCharges = 2;
        playerController.stability = 1.0;
        this.sound?.playGeneralsGongCrash?.();
        this.triggerCombo('【官將首護法辟邪】面繪虎紋手持三叉戟！神將賜福護法神盾 2 次碰撞免疫！', 880);
        this.sound?.speak?.('官將首威震八方！神將護法辟邪！神盾護體！');
        this.achievements?.unlock?.('GUAN_JIANG_SHOU_WARD');
      }
    });

    // 68. Update Taiwan High-Speed Rail 700T Viaduct & Bullet Train (台灣高鐵高架橋與700T子彈列車)
    this.thsrViaducts.forEach(viaduct => {
      if (viaduct.train) {
        viaduct.train.position.x += viaduct.trainDir * viaduct.trainSpeed * dt;
        if (viaduct.train.position.x > viaduct.maxX) {
          viaduct.train.position.x = viaduct.minX;
        }
      }
      if (viaduct.cooldown > 0) viaduct.cooldown -= dt;
      const parallelZDist = Math.abs(playerPos.z - viaduct.pos.z);
      const parallelXDist = viaduct.train ? Math.abs(playerPos.x - viaduct.train.position.x) : 999;
      if (parallelZDist < 20.0 && parallelXDist < 25.0 && playerSpeed > 20 && viaduct.cooldown <= 0 && !playerController.isCrashed) {
        viaduct.cooldown = 16.0;
        if (typeof playerController.triggerNitro === 'function') {
          playerController.triggerNitro(6.0);
        } else {
          playerController.speed = Math.max(playerController.speed, 35.0);
        }
        this.sound?.playThsrDopplerRumble?.();
        this.triggerCombo('【台灣高鐵音速超頻同騎】700T 子彈列車呼嘯破風！音速同騎極限狂飆！', 920);
        this.sound?.speak?.('高鐵700T音速呼嘯！全速超頻破空狂飆！');
        this.achievements?.unlock?.('THSR_SONIC_CHASE');
      }
    });

    // 69. Update YouBike 2.0 Smart Bicycle Rental Stations (YouBike 2.0 微笑單車站)
    this.youbikeStations.forEach(station => {
      if (station.cooldown > 0) station.cooldown -= dt;
      const dist = playerPos.distanceTo(station.pos);
      if (dist < 4.5 && station.cooldown <= 0 && !playerController.isCrashed) {
        station.cooldown = 16.0;
        playerController.speed = Math.min(34.0, playerController.speed + 6.0);
        this.sound?.playYoubikeBell?.();
        this.triggerCombo('【微笑單車綠能接駁】智慧車柱綠能低碳！靈巧切換隨騎隨還！', 520);
        this.sound?.speak?.('YouBike微笑單車站！綠能接駁輕快順暢！');
        this.achievements?.unlock?.('YOUBIKE_ECO_COMMUTER');
      }
    });

    // 70. Update 24-Hour Neon Claw Machine Arcade (24H 無人夾娃娃機旗艦店)
    this.clawArcades.forEach(arcade => {
      if (arcade.cooldown > 0) arcade.cooldown -= dt;
      const dist = playerPos.distanceTo(arcade.pos);
      if (dist < 5.2 && arcade.cooldown <= 0 && !playerController.isCrashed) {
        arcade.cooldown = 18.0;
        this.sound?.playClawJackpot?.();
        this.triggerCombo('【夾娃娃機保夾大滿貫】狂歡電子音爆發！巨型珍奶抱枕保夾出貨！', 650);
        this.sound?.speak?.('保夾大滿貫！巨型珍珠奶茶抱枕到手！');
        this.achievements?.unlock?.('CLAW_ARCADE_JACKPOT');
      }
    });

    // 71. Update Taiwan Freeway eTag Toll Gantries (eTag 高速公路電子收費門架)
    this.etagGantries.forEach(gantry => {
      if (gantry.cooldown > 0) gantry.cooldown -= dt;
      const dx = playerPos.x - gantry.pos.x;
      const dz = playerPos.z - gantry.pos.z;
      const rot = gantry.rotY || 0;
      const cos = Math.cos(-rot);
      const sin = Math.sin(-rot);
      const localX = dx * cos - dz * sin;
      const localZ = dx * sin + dz * cos;

      // Passing through the gantry lane
      if (Math.abs(localX) < 7.2 && Math.abs(localZ) < 3.8 && playerSpeed > 18 && gantry.cooldown <= 0 && !playerController.isCrashed) {
        gantry.cooldown = 12.0;
        playerController.speed = Math.min(38.0, playerController.speed + 7.0);
        this.sound?.playEtagBeep?.();
        this.triggerCombo('【eTag 零阻力過站】高速公路電子收費！極限超速嗶卡破風！', 780);
        this.sound?.speak?.('嗶！eTag扣款成功！高速公路飆速通行！');
        this.achievements?.unlock?.('ETAG_SPEED_PASS');
      }
    });

    // 72. Update Traditional Southern Lion Dance Troupe (祥獅獻瑞・醒獅團高樁採青與大堂鼓)
    this.lionDanceTroupes.forEach(troupe => {
      if (troupe.cooldown > 0) troupe.cooldown -= dt;
      const dist = playerPos.distanceTo(troupe.pos);

      // Idle animated breathing / bobbing
      if (troupe.lionDancer) {
        troupe.lionDancer.rotation.y = Math.sin(Date.now() * 0.003) * 0.12;
      }

      const isStunt = (playerController.isWheelie || (playerController.driftLevel && playerController.driftLevel > 0) || playerController.isHonking || playerSpeed > 16);
      if (dist < 13.5 && isStunt && troupe.cooldown <= 0 && !playerController.isCrashed) {
        troupe.cooldown = 16.0;
        if (troupe.lionDancer) {
          troupe.lionDancer.position.y = 2.8;
          setTimeout(() => {
            if (troupe.lionDancer) troupe.lionDancer.position.y = 2.45;
          }, 1200);
        }
        this.sound?.playLionDanceDrums?.();
        this.triggerCombo('【祥獅獻瑞高樁採青】醒獅騰空跳樁！鑼鼓喧天賜福行車平安！', 880);
        this.sound?.speak?.('祥獅獻瑞！鑼鼓喧天大吉大利！');
        this.achievements?.unlock?.('LION_DANCE_BLESSING');
      }
    });

    // 73. Update Taiwanese Night Market Ring Toss Arena (夜市經典九層套圈圈酒瓶特獎陣)
    this.ringTossStalls.forEach(stall => {
      if (stall.cooldown > 0) stall.cooldown -= dt;
      const dist = playerPos.distanceTo(stall.pos);
      if (dist < 5.2 && stall.cooldown <= 0 && !playerController.isCrashed) {
        stall.cooldown = 18.0;
        this.sound?.playRingTossClink?.();
        this.triggerCombo('【夜市套圈圈神準套中】神準盲拋套中特獎！全場驚呼讚嘆！', 680);
        this.sound?.speak?.('套中特獎啦！夜市套圈圈大滿貫！');
        this.achievements?.unlock?.('RING_TOSS_MASTER');
      }
    });

    // 74. Update Classic Taiwanese Ba-Pu Ice Cream Tricycle (古早味叭噗三輪冰淇淋車與十八啦彈珠台)
    this.bapuTricycles.forEach(trike => {
      if (trike.cooldown > 0) trike.cooldown -= dt;
      const dist = playerPos.distanceTo(trike.pos);
      const isInteracting = (playerController.isHonking || playerSpeed > 10);
      if (dist < 5.2 && isInteracting && trike.cooldown <= 0 && !playerController.isCrashed) {
        trike.cooldown = 18.0;
        playerController.engineTemp = 0.0;
        this.sound?.playBapuHorn?.();
        this.triggerCombo('【古早味叭噗十八啦】阿伯手捏喇叭雙響！十八啦豹子通殺引擎全冷卻！', 750);
        this.sound?.speak?.('叭噗！叭噗！十八啦豹子通殺！引擎全冷卻！');
        this.achievements?.unlock?.('BAPU_ICE_CREAM_NOSTALGIA');
      }
    });

    // 75. Update Heavy-Duty Concrete Mixer Trucks (台灣預拌混凝土車 / 旋轉攪拌桶工程卡車)
    this.cementMixers.forEach(mixer => {
      if (mixer.drum) mixer.drum.rotation.z += dt * 3.5;
      mixer.pos.z += mixer.dirZ * mixer.speed * dt;
      if (mixer.dirZ > 0 && mixer.pos.z > mixer.maxZ) {
        mixer.dirZ = -1;
        mixer.mesh.rotation.y = Math.PI;
      } else if (mixer.dirZ < 0 && mixer.pos.z < mixer.minZ) {
        mixer.dirZ = 1;
        mixer.mesh.rotation.y = 0;
      }
      if (mixer.wheels) {
        mixer.wheels.forEach(w => { w.rotation.x += dt * mixer.speed * 2.0; });
      }

      if (mixer.cooldown > 0) mixer.cooldown -= dt;
      const dist = playerPos.distanceTo(mixer.pos);
      const isTrailing = Math.abs(playerPos.x - mixer.pos.x) < 2.4 && dist < 6.5 && dist > 1.2;

      if (isTrailing && playerSpeed > 14 && !playerController.isCrashed) {
        mixer.draftTimer = (mixer.draftTimer || 0) + dt;
        if (mixer.draftTimer > 0.35 && mixer.cooldown <= 0) {
          mixer.cooldown = 14.0;
          playerController.speed = Math.min(36.0, playerController.speed + 6.5);
          this.sound?.playCementMixerRumble?.();
          this.triggerCombo('【水泥預拌車破風極速】緊咬巨大攪拌筒低壓尾流！極速破風狂飆！', 820);
          this.sound?.speak?.('水泥預拌車真空尾流！極速破風彈射！');
          this.achievements?.unlock?.('CEMENT_MIXER_DRAFTER');
        }
      } else {
        mixer.draftTimer = Math.max(0, (mixer.draftTimer || 0) - dt * 2);
      }
    });

    // 76. Update Taiwan Traditional Wheel Cake Pushcart (萬丹紅豆餅 / 車輪餅雙旋轉銅烤盤攤車)
    this.wheelCakeCarts.forEach(cart => {
      if (cart.griddleLeft) cart.griddleLeft.rotation.y += dt * 0.4;
      if (cart.griddleRight) cart.griddleRight.rotation.y -= dt * 0.4;
      if (cart.cooldown > 0) cart.cooldown -= dt;
      const dist = playerPos.distanceTo(cart.pos);
      if (dist < 4.8 && cart.cooldown <= 0 && !playerController.isCrashed) {
        cart.cooldown = 18.0;
        if (typeof playerController.triggerNitro === 'function') {
          playerController.triggerNitro(4.0);
        } else {
          playerController.speed = Math.min(36.0, playerController.speed + 5.0);
        }
        this.sound?.playWheelCakeSizzle?.();
        this.triggerCombo('【萬丹爆漿車輪餅超頻】現烤奶油紅豆爆漿香氣！氮氣瞬間滿載！', 680);
        this.sound?.speak?.('萬丹車輪餅出爐！爆漿熱氣全開！');
        this.achievements?.unlock?.('WHEEL_CAKE_BAKER');
      }
    });

    // Wanted Heat Passive Decay (每 20 秒自然降低一星)
    if (this.wantedHeat > 0 && !this.pursuitActive) {
      this.wantedDecayTimer += dt;
      if (this.wantedDecayTimer > 20) {
        this.wantedDecayTimer = 0;
        this.wantedHeat = Math.max(0, this.wantedHeat - 1);
        if (this.onWantedChange) this.onWantedChange(this.wantedHeat);
      }
    }
  }

  // The red light the rider is about to reach on the avenue, if any:
  // { dist, seconds } within `range` metres ahead, else null.
  // Line the avenue signals up as a green wave for a rider setting off from z
  // towards dir (+1 = +z). A shift used to open on a 35 s red at the first junction.
  greenWave(z, dir = 1, speed = 11) {
    const GREEN = 22, YELLOW = 3.5, RED = 35, CYCLE = GREEN + YELLOW + RED;
    for (const sig of this.trafficSignals) {
      const dist = (sig.interZ - z) * dir;
      if (dist < 0) continue;
      const pos = (((3 - dist / speed) % CYCLE) + CYCLE) % CYCLE;
      if (pos < GREEN) { sig.state = 'GREEN'; sig.timer = GREEN - pos; }
      else if (pos < GREEN + YELLOW) { sig.state = 'YELLOW'; sig.timer = GREEN + YELLOW - pos; }
      else { sig.state = 'RED'; sig.timer = CYCLE - pos; }
      sig.jumpStartAwarded = false;
      sig.redLightFined = false;
      sig.mesh?.userData?.updateSignal?.(sig.timer, sig.state);
      if (sig.state === 'RED') continue;
      // nobody is left mid-crossing in front of a light that just went green
      for (const p of this.pedestrians || []) {
        if (Math.abs(p.crossZ - sig.interZ) > 12 || p.waiting) continue;
        p.waiting = true;
        p.pos.x = p.pos.x >= 0 ? 6.1 : -6.1;
        p.dir = p.pos.x > 0 ? -1 : 1;
        if (p.mesh?.rotation) p.mesh.rotation.y = p.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      }
    }
  }

  // Fixed things standing in a traffic lane that wreck a rider who hits them, as
  // { x, z, r } circles. The street route steers round them (game/RoutePlanner.js).
  routeHazards() {
    return this.banquets.map(b => ({ x: b.pos.x, z: b.pos.z, r: 3.3 }));
  }

  redLightAhead(player, range = 60) {
    if (Math.abs(player.position.x) > 5) return null;
    const fwd = Math.cos(player.heading);
    if (Math.abs(fwd) < 0.7) return null;
    let best = null;
    for (const sig of this.trafficSignals) {
      if (sig.state !== 'RED' || sig.timer <= 5) continue;
      const ahead = (sig.interZ - player.position.z) * Math.sign(fwd) - 5.5;
      if (ahead > 0 && ahead < range && (!best || ahead < best.dist)) best = { dist: ahead, seconds: Math.ceil(sig.timer) };
    }
    return best;
  }

  // A checkpoint or crossing pedestrian the rider is about to reach too fast:
  // { kind: 'checkpoint' | 'sobriety' | 'crosswalk' | 'camera', dist } or null. Only reports while the
  // rider's speed would actually earn the fine, so the cue appears when it matters.
  ruleAhead(player, range = 45) {
    const kmh = player.getSpeedKmH();
    const fx = Math.sin(player.heading);
    const fz = Math.cos(player.heading);
    const ahead = (pos, maxSide, reach = range) => {
      const dx = pos.x - player.position.x;
      const dz = pos.z - player.position.z;
      const along = dx * fx + dz * fz;
      const side = Math.abs(dx * fz - dz * fx);
      return along > 2 && along < reach && side < maxSide ? along : null;
    };
    let best = null;
    const offer = (kind, dist) => { if (dist !== null && (!best || dist < best.dist)) best = { kind, dist }; };
    // The roadside checkpoint fines above 38 km/h and rewards a full stop; the breath-test
    // station rewards rolling through at 22 or less. Two rules, two cues.
    if (kmh > 30) {
      for (const cp of this.policeCheckpoints) if (!cp.checked) offer('checkpoint', ahead(cp.pos, 8));
    }
    if (kmh > 22 && this.sobrietyStationPos && !this.sobrietyStationChecked) offer('sobriety', ahead(this.sobrietyStationPos, 8));
    // Speed cameras fine above 60 km/h; at that pace the warning needs more road.
    if (kmh > 60 && !player.isPlateHidden) {
      for (const cam of this.speedCameras) if (!cam.triggered) offer('camera', ahead(cam.pos, 12, 80));
    }
    if (kmh > 18) {
      for (const p of this.pedestrians) if (Math.abs(p.pos.x) < 5.4) offer('crosswalk', ahead(p.pos, 4) !== null && ahead(p.pos, 4) < 28 ? ahead(p.pos, 4) : null);
    }
    return best;
  }

  addWantedHeat(amount) {
    // `policeLenient` (a rider's very first delivery): the police take note but do not chase.
    this.wantedHeat = Math.min(this.policeLenient ? 1 : 3, this.wantedHeat + amount);
    this.wantedDecayTimer = 0;
    if (this.onWantedChange) this.onWantedChange(this.wantedHeat);
    this.tryStartPursuit();
  }

  // The cruiser only patrols the main avenue. Starting a chase anywhere else used
  // to count as "escaped" a few seconds later, so it waits until the rider is there.
  tryStartPursuit() {
    if (this.wantedHeat < 2 || this.pursuitActive || !this.pursuitCruiser || this.policeLenient) return;
    const p = this.player;
    if (!this.realChase && p && Math.abs(p.position.x) > 5.8) return;
    this.startPursuit();
  }

  startPursuit() {
    this.pursuitActive = true;
    this.pursuitOutcome = null; // 'caught' | 'escaped' once it ends (read by PoliceRadio)
    if (this.pursuitCruiser) {
      this.pursuitCruiser.visible = true;
      // Pull out 32 m behind the rider (it used to appear at a fixed spot up north,
      // usually far enough away to be "lost" at once).
      const p = this.player;
      if (p && this.realChase) {
        const at = this.realChase.begin({ x: p.position.x, z: p.position.z, heading: p.heading });
        this.pursuitPos.set(at.x, 0, at.z);
        this.pursuitCruiser.rotation.y = this.realChase.heading;
      } else if (p) {
        const behind = Math.cos(p.heading) >= 0 ? -1 : 1;
        this.pursuitPos.set(THREE.MathUtils.clamp(p.position.x, -5.5, 5.5), 0, p.position.z + behind * 32);
      } else {
        this.pursuitPos.set(0, 0, -170);
      }
      this.pursuitCruiser.position.copy(this.pursuitPos);
    }
    this.pursuitSpeed = 16;
    this.pursuitLoseSightTimer = 0;
    this.sound?.playPoliceSiren();
    this.sound?.speak('警告！前方機車立即靠邊停車受檢！');
    if (this.onWantedChange) this.onWantedChange(this.wantedHeat);
  }

  stopPursuit() {
    this.pursuitActive = false;
    if (this.pursuitCruiser) {
      this.pursuitCruiser.visible = false;
    }
    this.sound?.stopPoliceSiren();
    if (this.onWantedChange) this.onWantedChange(this.wantedHeat);
  }

  triggerCombo(title, points) {
    if (this.onComboEvent) {
      this.onComboEvent(title, points);
      this.sound?.playComboSound();
    }
  }
}
