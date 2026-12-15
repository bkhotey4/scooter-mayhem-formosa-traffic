// CityGenerator.js - Procedural Taiwanese City with Shophouses, Alleys & Clutter
import * as THREE from 'three';
import { WORLD_BOUNDS, ROADS, LANDMARKS, expandWorld } from './ExplorationWorld.js';
import { enrichStreet, batchStaticStreet } from './StreetLife.js';
import { CityDressing } from './CityDressing.js';

export class CityGenerator {
  constructor(scene, modelFactory) {
    this.scene = scene;
    this.factory = modelFactory;

    this.cityBounds = { ...WORLD_BOUNDS };
    this.gutterPositions = [];
    this.streetSegments = [];
    this.deliveryDestinations = [];
    this.colliders = [];
    this.hookTurnBoxes = [];
    this.bobaShopPos = new THREE.Vector3(0, 0, -140);
    this.roadPatches = [];
    this.speedBumps = [];
    this.airCompressorPos = new THREE.Vector3(-6.2, 0, 148);
    this.sobrietyCheckpointPos = new THREE.Vector3(2.5, 0, 45);
    this.dressing = new CityDressing(scene, modelFactory);
  }

  generateCity() {
    const existing = new Set(this.scene.children);
    this.createGroundAndRoads();
    this.createNorthGateMonument();
    this.createRoadPatchesAndBumps();
    this.createBuildings();
    this.createStreetFacilities();
    this.createSidewalkClutter();
    enrichStreet(this.scene, this.factory, this.colliders);
    expandWorld(this.scene, this.factory, this.colliders);
    batchStaticStreet(this.scene, this.scene.children.filter(o => !existing.has(o)), Object.values(this.factory.materials));
    // Added after batching: the signs are already one merged mesh and the
    // crowd is instanced + animated, so they must stay out of the static batch.
    this.dressing.finalize();
    this.createDeliveryPoints();

    return {
      bounds: this.cityBounds,
      roads: ROADS,
      landmarks: LANDMARKS,
      gutters: this.gutterPositions,
      segments: this.streetSegments,
      bobaShop: this.bobaShopPos,
      pickupBeacon: this.pickupBeacon,
      destinations: this.deliveryDestinations,
      colliders: this.colliders,
      hookTurnBoxes: this.hookTurnBoxes,
      roadPatches: this.roadPatches,
      speedBumps: this.speedBumps,
      airCompressor: this.airCompressorPos,
      sobrietyCheckpoint: this.sobrietyCheckpointPos
    };
  }

  // Painted straight-ahead arrow, pointing +z, shared by every lane.
  laneArrowGeometry() {
    if (!this._laneArrow) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([
        -0.09, 0, -1.6, 0.09, 0, -1.6, 0.09, 0, 0.5, -0.09, 0, 0.5,
        -0.38, 0, 0.5, 0.38, 0, 0.5, 0, 0, 1.6
      ], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(7).fill([0, 1, 0]).flat(), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(14), 2));
      g.setIndex([0, 2, 1, 0, 3, 2, 4, 6, 5]);
      this._laneArrow = g;
    }
    return this._laneArrow;
  }

  createGroundAndRoads() {
    // 1. Asphalt Ground (expanded to 760m x 1260m)
    const groundGeo = new THREE.PlaneGeometry(760, 1260);
    groundGeo.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(groundGeo, this.factory.materials.asphalt);
    ground.receiveShadow = true;
    this.scene.add(ground);

    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xffeb3b });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const redMat = new THREE.MeshBasicMaterial({ color: 0xd50000 });

    // 2. Main Avenue Block Segments (Avoiding 9 cross-street intersections: -420, -345, -230, -115, 0, 115, 230, 345, 420)
    const mainBlockSegs = [
      { len: 65, centerZ: -382.5 },
      { len: 95, centerZ: -287.5 },
      { len: 26, centerZ: -250 },
      { len: 94, centerZ: -172.5 },
      { len: 94, centerZ: -57.5 },
      { len: 94, centerZ: 57.5 },
      { len: 94, centerZ: 172.5 },
      { len: 26, centerZ: 250 },
      { len: 95, centerZ: 287.5 },
      { len: 65, centerZ: 382.5 }
    ];

    mainBlockSegs.forEach(seg => {
      // Central Double Yellow Lines along Z axis
      [-0.15, 0.15].forEach(x => {
        const lineGeo = new THREE.PlaneGeometry(0.12, seg.len);
        lineGeo.rotateX(-Math.PI / 2);
        const line = new THREE.Mesh(lineGeo, yellowMat);
        line.position.set(x, 0.02, seg.centerZ);
        this.scene.add(line);
      });

      // White Lane Boundary Lines
      [-5.5, 5.5].forEach(x => {
        const lineGeo = new THREE.PlaneGeometry(0.15, seg.len);
        lineGeo.rotateX(-Math.PI / 2);
        const line = new THREE.Mesh(lineGeo, whiteMat);
        line.position.set(x, 0.02, seg.centerZ);
        this.scene.add(line);
      });

      // Dashed lane dividers, turning solid on the approach to each junction
      [-2.85, 2.85].forEach(x => {
        const start = seg.centerZ - seg.len / 2, end = seg.centerZ + seg.len / 2, solid = Math.min(14, seg.len / 3);
        const strip = (z0, z1) => {
          const g = new THREE.PlaneGeometry(0.12, z1 - z0);
          g.rotateX(-Math.PI / 2);
          const m = new THREE.Mesh(g, whiteMat);
          m.position.set(x, 0.02, (z0 + z1) / 2);
          this.scene.add(m);
        };
        strip(start + 2, start + solid);
        strip(end - solid, end - 2);
        for (let z = start + solid + 4; z + 4 < end - solid; z += 10) strip(z, z + 4);
      });

      // Red Curb Lines
      [-6.8, 6.8].forEach(x => {
        const redLineGeo = new THREE.PlaneGeometry(0.15, seg.len);
        redLineGeo.rotateX(-Math.PI / 2);
        const redLine = new THREE.Mesh(redLineGeo, redMat);
        redLine.position.set(x, 0.02, seg.centerZ);
        this.scene.add(redLine);
      });

      // Sidewalk Pavements (騎樓人行道 - width 2.8m, along X = -8.3 and +8.3)
      [-8.3, 8.3].forEach(x => {
        const swGeo = new THREE.BoxGeometry(2.8, 0.25, seg.len);
        const sw = new THREE.Mesh(swGeo, this.factory.materials.sidewalk);
        sw.position.set(x, 0.12, seg.centerZ);
        sw.receiveShadow = true;
        this.scene.add(sw);
      });
    });

    // 3. Road Metal Gutter Covers (水溝蓋) along Main Avenue & Side Alleys
    for (let z = -380; z <= 380; z += 18) {
      if ([-420, -345, -230, -115, 0, 115, 230, 345, 420].some(cz => Math.abs(z - cz) < 14)) continue;
      // Main Avenue Gutters
      [-6.1, 6.1].forEach(x => {
        const gutter = this.factory.createGutterCover(12);
        gutter.position.set(x, 0.01, z);
        this.scene.add(gutter);
        this.gutterPositions.push({ x, z, length: 12 });
      });

      // West Alley Gutter (老街防火巷水溝蓋)
      const westGutter = this.factory.createGutterCover(12);
      westGutter.position.set(-34.8, 0.01, z);
      this.scene.add(westGutter);
      this.gutterPositions.push({ x: -34.8, z, length: 12 });

      // East Alley Gutter (夜市美食後巷水溝蓋)
      const eastGutter = this.factory.createGutterCover(12);
      eastGutter.position.set(34.8, 0.01, z);
      this.scene.add(eastGutter);
      this.gutterPositions.push({ x: 34.8, z, length: 12 });
    }

    // 4. Nine Cross Streets (東西向橫向大道 - 北麓大道、北門圓環、南京西路、中正大道、和平西路、南環大道、信義商圈、南山大道)
    const intersectionsZ = [-420, -345, -230, -115, 0, 115, 230, 345, 420];
    intersectionsZ.forEach(z => {
      // Cross Street Double Yellow Lines along Z = z, running between vertical avenues
      [-0.15, 0.15].forEach(dz => {
        [
          { startX: -205, endX: -130 },
          { startX: -120, endX: -68 },
          { startX: -62, endX: -35 },
          { startX: -29, endX: -6.5 },
          { startX: 6.5, endX: 29 },
          { startX: 35, endX: 62 },
          { startX: 68, endX: 120 },
          { startX: 130, endX: 205 }
        ].forEach(span => {
          const spanLen = span.endX - span.startX;
          const spanCenter = (span.startX + span.endX) / 2;
          const yGeo = new THREE.PlaneGeometry(spanLen, 0.12);
          yGeo.rotateX(-Math.PI / 2);
          const yMesh = new THREE.Mesh(yGeo, yellowMat);
          yMesh.position.set(spanCenter, 0.02, z + dz);
          this.scene.add(yMesh);
        });
      });

      // Cross Street White Border Lines
      [-4.6, 4.6].forEach(dz => {
        [
          { startX: -205, endX: -130 },
          { startX: -120, endX: -68 },
          { startX: -62, endX: -35 },
          { startX: -29, endX: -6.5 },
          { startX: 6.5, endX: 29 },
          { startX: 35, endX: 62 },
          { startX: 68, endX: 120 },
          { startX: 130, endX: 205 }
        ].forEach(span => {
          const spanLen = span.endX - span.startX;
          const spanCenter = (span.startX + span.endX) / 2;
          const wGeo = new THREE.PlaneGeometry(spanLen, 0.15);
          wGeo.rotateX(-Math.PI / 2);
          const wMesh = new THREE.Mesh(wGeo, whiteMat);
          wMesh.position.set(spanCenter, 0.02, z + dz);
          this.scene.add(wMesh);
        });
      });

      // Cross Street Sidewalks (North & South of cross streets, leaving avenues open)
      [-6.5, 6.5].forEach(dz => {
        [-20.0, 20.0].forEach(cx => {
          const cSwGeo = new THREE.BoxGeometry(14.0, 0.25, 2.6);
          const cSw = new THREE.Mesh(cSwGeo, this.factory.materials.sidewalk);
          cSw.position.set(cx, 0.12, z + dz);
          cSw.receiveShadow = true;
          this.scene.add(cSw);
        });
      });

      // Corner pavements joining the avenue's sidewalk to the cross street's
      [-1, 1].forEach(sx => [-1, 1].forEach(sz => {
        [[6.9, 13, 5.2, 7.8], [6.9, 9.7, 7.8, 10.5]].forEach(([x0, x1, z0, z1]) => {
          const corner = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.25, z1 - z0), this.factory.materials.sidewalk);
          corner.position.set(sx * (x0 + x1) / 2, 0.12, z + sz * (z0 + z1) / 2);
          corner.receiveShadow = true;
          this.scene.add(corner);
        });
      }));

      // Stop lines ahead of every crosswalk, one per approach (traffic keeps right)
      [[-2.85, z - 8.5, 5.1, 0.4], [2.85, z + 8.5, 5.1, 0.4], [-9.0, z + 2.4, 0.4, 4.2], [9.0, z - 2.4, 0.4, 4.2]].forEach(([x, lz, w, d]) => {
        const g = new THREE.PlaneGeometry(w, d);
        g.rotateX(-Math.PI / 2);
        const line = new THREE.Mesh(g, whiteMat);
        line.position.set(x, 0.022, lz);
        this.scene.add(line);
      });

      // Straight-ahead arrows in both lanes of each avenue approach
      [[-1, 1], [1, -1]].forEach(([sx, dir]) => [1.45, 4.2].forEach(lane => {
        const arrow = new THREE.Mesh(this.laneArrowGeometry(), whiteMat);
        arrow.position.set(sx * lane, 0.022, z - dir * 15);
        if (dir < 0) arrow.rotation.y = Math.PI;
        this.scene.add(arrow);
      }));

      // Main Road Crosswalk stripes (North and South of intersection)
      for (let x = -5; x <= 5; x += 1.0) {
        const stripeGeo = new THREE.PlaneGeometry(0.5, 3.5);
        stripeGeo.rotateX(-Math.PI / 2);
        const stripe = new THREE.Mesh(stripeGeo, whiteMat);
        stripe.position.set(x, 0.025, z - 6);
        this.scene.add(stripe);

        const stripe2 = stripe.clone();
        stripe2.position.set(x, 0.025, z + 6);
        this.scene.add(stripe2);
      }

      // Cross Street Crosswalk stripes (West and East of intersection)
      for (let sz = -4.5; sz <= 4.5; sz += 1.0) {
        const crossStripeGeo = new THREE.PlaneGeometry(3.5, 0.5);
        crossStripeGeo.rotateX(-Math.PI / 2);
        const cStripeW = new THREE.Mesh(crossStripeGeo, whiteMat);
        cStripeW.position.set(-6.5, 0.025, z + sz);
        this.scene.add(cStripeW);

        const cStripeE = cStripeW.clone();
        cStripeE.position.set(6.5, 0.025, z + sz);
        this.scene.add(cStripeE);
      }

      // Scooter Waiting Box (兩段式左轉待轉區)
      const box1 = this.factory.createScooterWaitingBox();
      box1.position.set(-3.4, 0.03, z + 2.4);
      box1.rotation.y = -Math.PI / 2;
      this.scene.add(box1);

      const box2 = this.factory.createScooterWaitingBox();
      box2.position.set(3.4, 0.03, z - 2.4);
      box2.rotation.y = Math.PI / 2;
      this.scene.add(box2);

      // 4.1. Transverse Deceleration Stripes (橫向減速標線)
      [-18, 18].forEach(offsetZ => {
        const decelCenterZ = z + offsetZ;
        for (let s = -2.2; s <= 2.2; s += 1.1) {
          // White rumble lines, laid only across the lanes that approach the junction
          const decelGeo = new THREE.PlaneGeometry(5.0, 0.15);
          decelGeo.rotateX(-Math.PI / 2);
          const decelLine = new THREE.Mesh(decelGeo, whiteMat);
          decelLine.position.set(offsetZ < 0 ? -2.85 : 2.85, 0.024, decelCenterZ + s);
          this.scene.add(decelLine);
        }
      });

      this.hookTurnBoxes.push(
        { x: -3.4, z: z + 2.4, interZ: z, id: `box1_${z}`, radius: 2.2, completed: false },
        { x: 3.4, z: z - 2.4, interZ: z, id: `box2_${z}`, radius: 2.2, completed: false }
      );
    });

    // 5. Parallel Alleys Decor & Markings
    // 5.1 West Alley (X = -32)
    [-35.0, -29.0].forEach(ax => {
      for (let az = -215; az <= 215; az += 6) {
        if ([-230, -115, 0, 115, 230].some(cz => Math.abs(az - cz) < 9)) continue;
        const dashGeo = new THREE.PlaneGeometry(0.12, 3.2);
        dashGeo.rotateX(-Math.PI / 2);
        const dash = new THREE.Mesh(dashGeo, whiteMat);
        dash.position.set(ax, 0.02, az);
        this.scene.add(dash);
      }
    });

    // 5.2 East Alley (X = 32)
    [-35.0, -29.0].forEach(ax => {
      for (let az = -215; az <= 215; az += 6) {
        if ([-230, -115, 0, 115, 230].some(cz => Math.abs(az - cz) < 9)) continue;
        const dashGeo = new THREE.PlaneGeometry(0.12, 3.2);
        dashGeo.rotateX(-Math.PI / 2);
        const dash = new THREE.Mesh(dashGeo, whiteMat);
        dash.position.set(-ax, 0.02, az);
        this.scene.add(dash);
      }
    });

    // East Alley Overhead Festive Red Lantern Strings (夜市紅燈籠天幕)
    const redLanternMat = new THREE.MeshStandardMaterial({
      color: 0xff1744,
      emissive: 0xd50000,
      emissiveIntensity: 0.6,
      roughness: 0.3
    });
    for (let lz = -200; lz <= 200; lz += 16) {
      if ([-230, -115, 0, 115, 230].some(cz => Math.abs(lz - cz) < 12)) continue;
      const wireCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(28.8, 5.2, lz),
        new THREE.Vector3(32.0, 4.6, lz),
        new THREE.Vector3(35.2, 5.2, lz)
      ]);
      const wireMesh = new THREE.Mesh(
        new THREE.TubeGeometry(wireCurve, 12, 0.02, 4, false),
        new THREE.MeshBasicMaterial({ color: 0x222222 })
      );
      this.scene.add(wireMesh);

      [-1.8, 0, 1.8].forEach(dx => {
        const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.35, 8), redLanternMat);
        lantern.position.set(32.0 + dx, 4.6 - Math.abs(dx) * 0.15 - 0.22, lz);
        this.scene.add(lantern);
      });
    }
  }

  // Historic Landmark: North Gate (台北府城北門・承恩門) Roundabout Monument
  createNorthGateMonument() {
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, -230);

    // 1. Roundabout circular curb plaza (圓環安全島)
    const islandGeo = new THREE.CylinderGeometry(7.5, 7.5, 0.35, 32);
    const islandMat = new THREE.MeshStandardMaterial({ color: 0x5a6358, roughness: 0.8 });
    const island = new THREE.Mesh(islandGeo, islandMat);
    island.position.y = 0.17;
    gateGroup.add(island);

    // Roundabout lush lawn
    const lawnGeo = new THREE.CylinderGeometry(7.0, 7.0, 0.38, 32);
    const lawnMat = new THREE.MeshStandardMaterial({ color: 0x486b45, roughness: 0.9 });
    const lawn = new THREE.Mesh(lawnGeo, lawnMat);
    lawn.position.y = 0.2;
    gateGroup.add(lawn);

    // 2. Fortress Stone Base (台北府城北門・紅磚城台)
    const fortressMat = new THREE.MeshStandardMaterial({ color: 0x8b3a32, roughness: 0.85 });
    
    // Left & Right solid abutments leaving center archway open (X: -1.7 to 1.7)
    const abutmentGeo = new THREE.BoxGeometry(2.8, 3.2, 6.2);
    const leftAbutment = new THREE.Mesh(abutmentGeo, fortressMat);
    leftAbutment.position.set(-3.1, 1.8, 0);
    gateGroup.add(leftAbutment);

    const rightAbutment = leftAbutment.clone();
    rightAbutment.position.set(3.1, 1.8, 0);
    gateGroup.add(rightAbutment);

    // Arch header beam over the tunnel
    const archTopGeo = new THREE.BoxGeometry(3.6, 0.7, 6.2);
    const archTop = new THREE.Mesh(archTopGeo, fortressMat);
    archTop.position.set(0, 3.05, 0);
    gateGroup.add(archTop);

    // 3. Second Floor Wooden Pavilion (木造城樓)
    const pavilionWallMat = new THREE.MeshStandardMaterial({ color: 0xa83a2a, roughness: 0.7 });
    const pavilionGeo = new THREE.BoxGeometry(8.2, 1.8, 5.4);
    const pavilion = new THREE.Mesh(pavilionGeo, pavilionWallMat);
    pavilion.position.set(0, 4.3, 0);
    gateGroup.add(pavilion);

    // Traditional lattice window accents (木質格扇窗)
    const latticeMat = new THREE.MeshStandardMaterial({ color: 0x2e1810, roughness: 0.6 });
    [-2.2, 0, 2.2].forEach(wx => {
      [-2.72, 2.72].forEach(wz => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.08), latticeMat);
        win.position.set(wx, 4.3, wz);
        gateGroup.add(win);
      });
    });

    // 4. Swallowtail / Hip-and-Gable Roof (傳統閩南式燕尾翹脊屋頂)
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x2f3e3a, roughness: 0.5 });
    
    // Lower eaves
    const lowerEavesGeo = new THREE.ConeGeometry(6.6, 1.4, 4);
    lowerEavesGeo.rotateY(Math.PI / 4);
    const lowerEaves = new THREE.Mesh(lowerEavesGeo, roofMat);
    lowerEaves.position.set(0, 5.6, 0);
    lowerEaves.scale.set(1.4, 0.7, 1.0);
    gateGroup.add(lowerEaves);

    // Upper ridge & ridge ornament (燕尾正脊)
    const ridgeGeo = new THREE.BoxGeometry(9.6, 0.35, 0.5);
    const ridge = new THREE.Mesh(ridgeGeo, roofMat);
    ridge.position.set(0, 6.2, 0);
    gateGroup.add(ridge);

    // Swallowtail flared tips (燕尾翹脊)
    [-4.8, 4.8].forEach(rx => {
      const tipGeo = new THREE.ConeGeometry(0.35, 0.8, 4);
      const tip = new THREE.Mesh(tipGeo, roofMat);
      tip.position.set(rx, 6.4, 0);
      tip.rotation.z = rx < 0 ? -0.4 : 0.4;
      gateGroup.add(tip);
    });

    // 5. Plaque "承恩門" and "北門" (門額石匾)
    const plaqueMat = new THREE.MeshStandardMaterial({ color: 0xd8caa5, roughness: 0.6 });
    [-3.12, 3.12].forEach((pz, pIdx) => {
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.65, 0.12), plaqueMat);
      plaque.position.set(0, 2.85, pz);
      gateGroup.add(plaque);
      const plaqueText = this.factory.createTextTexture(pIdx === 0 ? '北門' : '承恩門', '#222222', '#d8caa5', 28);
      const plaqueMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.9, 0.55),
        new THREE.MeshBasicMaterial({ map: plaqueText })
      );
      plaqueMesh.position.set(0, 2.85, pz + (pIdx === 0 ? -0.07 : 0.07));
      if (pIdx === 0) plaqueMesh.rotation.y = Math.PI;
      gateGroup.add(plaqueMesh);
    });

    // 6. Roundabout Road Arrows & Directional Ring (環形標線)
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let ang = 0; ang < Math.PI * 2; ang += Math.PI / 2) {
      const arGeo = new THREE.PlaneGeometry(0.7, 2.2);
      arGeo.rotateX(-Math.PI / 2);
      const ar = new THREE.Mesh(arGeo, arrowMat);
      ar.position.set(Math.cos(ang) * 9.2, 0.025, Math.sin(ang) * 9.2);
      ar.rotation.y = -ang + Math.PI / 2;
      gateGroup.add(ar);
    }

    this.scene.add(gateGroup);

    // Colliders for the fortress abutments (Tunnel between X = -1.6 and 1.6 is drivable!)
    this.colliders.push({
      minX: -4.6, maxX: -1.6,
      minZ: -233.2, maxZ: -226.8,
      type: 'wall'
    });
    this.colliders.push({
      minX: 1.6, maxX: 4.6,
      minZ: -233.2, maxZ: -226.8,
      type: 'wall'
    });
  }

  createBuildings() {
    const signs = [
      { text: '五十嵐', sub: '珍珠奶茶專賣' },
      { text: '永和豆漿', sub: '宵夜早餐大冰奶' },
      { text: '阿美鹽酥雞', sub: '蒜味九層塔' },
      { text: '黑糖珍珠', sub: '手工手炒黑糖' },
      { text: '大眾機車行', sub: '換機油傳動保養' },
      { text: '檳榔西施', sub: '雙子星包葉仔' },
      { text: '夾娃娃世界', sub: '保夾出貨保證' },
      { text: '正忠排骨飯', sub: '傳統美味便當' },
      { text: '文青咖啡', sub: '手沖單品咖啡' },
      { text: '東區滷味', sub: '特製中藥滷汁' },
      { text: '全家便當店', sub: '冷氣開放座位區' },
      { text: '宮廟祈福', sub: '香火鼎盛保平安' },
      { text: '鼎泰豐小籠包', sub: '黃金十八摺' },
      { text: '鬍鬚張魯肉飯', sub: '道地台灣小吃' },
      { text: '台灣中油', sub: '95無鉛加滿' },
      { text: '西門刺青', sub: '傳統日式浮世繪' }
    ];

    let signIdx = 0;

    // 8 Urban Blocks along Z (between cross streets: -420, -345, -230, -115, 0, 115, 230, 345, 420)
    const blockRanges = [
      { minZ: -410, maxZ: -355, stepZ: 22 },
      { minZ: -335, maxZ: -242, stepZ: 22 },
      { minZ: -218, maxZ: -128, stepZ: 18 },
      { minZ: -102, maxZ: -12, stepZ: 18 },
      { minZ: 12, maxZ: 102, stepZ: 18 },
      { minZ: 128, maxZ: 218, stepZ: 18 },
      { minZ: 242, maxZ: 335, stepZ: 22 },
      { minZ: 355, maxZ: 410, stepZ: 22 }
    ];

    blockRanges.forEach(b => {
      for (let z = b.minZ + 8; z <= b.maxZ - 6; z += b.stepZ) {
        // Shophouse rows: [x, width, base height, height jitter, facing]
        // Central (±18) face Main Avenue, mid (±48) the alleys, far (±95) the avenues.
        [
          [-18, 15, 14, 8, Math.PI / 2], [18, 15, 14, 8, -Math.PI / 2],
          [-48, 14, 12, 6, Math.PI / 2], [48, 14, 12, 6, -Math.PI / 2],
          [-95, 20, 16, 8, Math.PI / 2], [95, 20, 16, 8, -Math.PI / 2]
        ].forEach(([x, w, baseH, jitter, rotY]) => {
          const sign = signs[signIdx % signs.length]; signIdx++;
          const h = baseH + Math.random() * jitter;
          // Shophouses share party walls: each lot runs to its neighbours, clipped
          // to the block. Only the walls at the two block ends are exposed.
          const z0 = Math.max(b.minZ, z - b.stepZ / 2), z1 = Math.min(b.maxZ, z + b.stepZ / 2);
          const lot = z1 - z0, lotZ = (z0 + z1) / 2;
          const first = z - b.stepZ < b.minZ + 8, last = z + b.stepZ > b.maxZ - 6;
          // Rotated +90°, local +x points to -z; rotated -90°, to +z.
          const sides = rotY > 0 ? [last, first] : [first, last];
          const bldg = this.factory.createTaiwanBuilding(lot, h, 15, sign.text, sign.sub, { sides });
          bldg.position.set(x, 0, lotZ);
          bldg.rotation.y = rotY;
          this.scene.add(bldg);
          this.dressing.addBuilding(bldg, lot, h, 15, { mainStreet: Math.abs(x) === 18 });
        });
      }

      // Solid Colliders for the 6 urban blocks in this Z slice
      // Inner West Block (between Main Ave and West Alley)
      this.colliders.push({ minX: -26.0, maxX: -10.2, minZ: b.minZ, maxZ: b.maxZ, type: 'wall' });
      // Inner East Block (between Main Ave and East Alley)
      this.colliders.push({ minX: 10.2, maxX: 26.0, minZ: b.minZ, maxZ: b.maxZ, type: 'wall' });

      // Mid West Block (between West Alley and West Avenue)
      this.colliders.push({ minX: -55.0, maxX: -38.5, minZ: b.minZ, maxZ: b.maxZ, type: 'wall' });
      // Mid East Block (between East Alley and East Avenue)
      this.colliders.push({ minX: 38.5, maxX: 55.0, minZ: b.minZ, maxZ: b.maxZ, type: 'wall' });

      // Far West Block (between West Avenue and Waterfront Avenue)
      this.colliders.push({ minX: -115.0, maxX: -75.0, minZ: b.minZ, maxZ: b.maxZ, type: 'wall' });
      // Far East Block (between East Avenue and East Ring Avenue)
      this.colliders.push({ minX: 75.0, maxX: 115.0, minZ: b.minZ, maxZ: b.maxZ, type: 'wall' });
    });
  }

  createSidewalkClutter() {
    // Generate chaotic obstacles & traffic spawn segments across expanded city
    const zList = [
      -380, -320, -260, -200, -140, -115, -65, -40, -20,
      25, 50, 70, 115, 140, 200, 260, 320, 380
    ];

    zList.forEach((z, i) => {
      // Transformer box (台電變電箱)
      if (i % 3 === 0) {
        const box = this.factory.createTaipowerBox();
        const posX = i % 2 === 0 ? -7.8 : 7.8;
        box.position.set(posX, 0, z + 5);
        this.scene.add(box);
        this.colliders.push({
          minX: posX - 0.75, maxX: posX + 0.75,
          minZ: z + 5 - 0.5, maxZ: z + 5 + 0.5,
          type: 'box'
        });
      }

      // Clustered Flower Pots (紅塑膠盆栽陣)
      if (i % 2 === 1) {
        const pots = this.factory.createFlowerPots();
        const posX = i % 3 === 0 ? -7.2 : 7.2;
        pots.position.set(posX, 0, z - 4);
        this.scene.add(pots);
        this.colliders.push({
          minX: posX - 0.7, maxX: posX + 0.7,
          minZ: z - 4 - 0.45, maxZ: z - 4 + 0.45,
          type: 'pots'
        });
      }

      // Traffic Event Configurations for this segment
      const seg = {
        hasAlphard: (i % 2 === 0),
        alphardX: i % 4 === 0 ? -4.6 : 4.6, // double-parked blocking half lane!
        alphardZ: z,
        alphardRot: i % 4 === 0 ? 0 : Math.PI,

        hasTaxi: (i % 3 === 1),
        taxiX: (i % 3 === 1) ? 4.8 : -4.8,
        taxiZ: z + 12,
        taxiRot: 0,

        hasTruck: (i % 4 === 2),
        truckX: -4.8,
        truckZ: z - 10,
        truckRot: 0,

        hasGrandma: (i % 2 === 1),
        grandmaX: i % 3 === 0 ? -2.2 : 2.2,
        grandmaZ: z - 25,
        grandmaRot: 0,

        hasDog: (i % 3 === 2),
        dogX: i % 2 === 0 ? -7.5 : 7.5,
        dogZ: z + 2,

        hasAcDrip: (i % 2 === 0),
        acX: i % 4 === 0 ? -4.2 : 4.2,
        acZ: z - 3,

        // New Expanded Features:
        hasSpeedCamera: (i === 2 || i === 7),
        camX: (i === 2) ? 6.5 : -6.5,
        camZ: z - 8,
        camRot: (i === 2) ? Math.PI : 0,

        hasSnitch: (i === 1 || i === 8),
        snitchX: (i === 1) ? -7.2 : 7.2,
        snitchZ: z + 6,

        // The palanquin sways right across the avenue. It used to do so 4 m behind the
        // tea shop where every shift starts, which is where the chase camera sits: the
        // first view of the game was the inside of a palanquin. It now parades a block
        // further north, with its firecrackers.
        hasTempleParade: (i === 4),
        templeX: 0,
        templeZ: z - 42,

        hasFirecrackers: (i === 4),
        firecrackerX: 0,
        firecrackerZ: z - 52,

        hasPothole: (i % 3 === 0),
        potholeX: (i % 2 === 0) ? -2.5 : 2.5,
        potholeZ: z + 16,

        // Taiwanese Cast-Iron Utility Manholes (人孔蓋)
        hasManhole: (i % 2 === 1),
        manholeX: (i % 3 === 0) ? -2.8 : ((i % 3 === 1) ? 2.6 : -1.5),
        manholeZ: z + 6,
        manholeType: (i % 3 === 0) ? 'taipower' : ((i % 3 === 1) ? 'water' : 'sewer'),

        // Iconic Taiwanese Hazards & Landmarks:
        hasTricycle: (i === 3 || i === 8),
        tricycleX: (i === 3) ? -4.2 : 4.2,
        tricycleZ: z + 8,

        hasSoundTruck: (i === 5),
        soundTruckX: 4.8,
        soundTruckZ: z - 5,

        hasSteelPlate: (i === 0 || i === 6),
        plateX: (i === 0) ? -2.0 : 2.0,
        plateZ: z + 2,

        hasPhotographer: (i === 3 || i === 7),
        photographerX: (i === 3) ? -7.8 : 7.8,
        photographerZ: z + 10,

        hasBetelNut: (i === 2 || i === 7),
        kioskX: (i === 2) ? -7.5 : 7.5,
        kioskZ: z + 4,

        hasPoliceCheckpoint: (i === 6),
        policeX: 4.5,
        policeZ: z - 6,

        // Street Hogs & Municipal Waste Truck:
        hasStreetHog: (i % 2 === 0),
        hogX: (i % 4 === 0) ? -5.6 : 5.6,
        hogZ: z - 14,
        hogType: (i % 3),

        hasGarbageTruck: (i === 1),
        garbageX: -4.4,
        garbageZ: z + 22,

        // Rival Delivery Monkey & Night Market Stalls:
        hasRivalMonkey: (i === 0),
        monkeyX: 2.2,
        monkeyZ: z - 30,

        hasMarketStall: (i === 3 || i === 7),
        stallX: (i === 3) ? -7.0 : 7.0,
        stallZ: z - 4,
        stallType: (i % 2),

        // Mazu Pink Supercar Procession:
        hasPinkSupercar: (i === 4),
        mazuX: -1.8,
        mazuZ: z + 12
      };

      // Add Market Stall Collider
      if (seg.hasMarketStall) {
        this.colliders.push({
          minX: seg.stallX - 0.8, maxX: seg.stallX + 0.8,
          minZ: seg.stallZ - 0.6, maxZ: seg.stallZ + 0.6,
          type: 'stall'
        });
      }

      // Add Car & Obstacle Colliders
      if (seg.hasAlphard) {
        this.colliders.push({
          minX: seg.alphardX - 1.1, maxX: seg.alphardX + 1.1,
          minZ: seg.alphardZ - 2.3, maxZ: seg.alphardZ + 2.3,
          type: 'car'
        });
      }
      if (seg.hasTaxi) {
        this.colliders.push({
          minX: seg.taxiX - 0.95, maxX: seg.taxiX + 0.95,
          minZ: seg.taxiZ - 2.0, maxZ: seg.taxiZ + 2.0,
          type: 'car'
        });
      }
      if (seg.hasTruck) {
        this.colliders.push({
          minX: seg.truckX - 1.0, maxX: seg.truckX + 1.0,
          minZ: seg.truckZ - 2.2, maxZ: seg.truckZ + 2.2,
          type: 'car'
        });
      }
      if (seg.hasBetelNut) {
        this.colliders.push({
          minX: seg.kioskX - 1.4, maxX: seg.kioskX + 1.4,
          minZ: seg.kioskZ - 1.1, maxZ: seg.kioskZ + 1.1,
          type: 'building'
        });
      }
      if (seg.hasPoliceCheckpoint) {
        this.colliders.push({
          minX: seg.policeX - 1.1, maxX: seg.policeX + 1.1,
          minZ: seg.policeZ - 2.2, maxZ: seg.policeZ + 2.2,
          type: 'car'
        });
      }

      this.streetSegments.push(seg);
    });
  }

  createDeliveryPoints() {
    // 1. Boba Shop Pickup Station (Starting Point)
    const bobaSign = this.factory.createTextTexture('正宗黑糖珍珠鮮奶', '#ffeb3b', '#000000', 30, '★ 取餐起點 ★');
    const bobaSignMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4, 1.2, 0.4),
      new THREE.MeshStandardMaterial({ map: bobaSign, emissive: 0xffd54f, emissiveIntensity: 0.5 })
    );
    bobaSignMesh.position.set(-8, 3.5, this.bobaShopPos.z);
    this.scene.add(bobaSignMesh);

    // Glowing Hologram Beacon at Pickup Point
    const pickupBeacon = this.createBeacon(this.bobaShopPos.x, this.bobaShopPos.z, 0x00e676);
    this.scene.add(pickupBeacon);
    this.pickupBeacon = pickupBeacon;

    // 2. Customer Delivery Destinations (Crazy Taxi Style Drop-off Spots across multiple routes and districts)
    const dropCoords = [
      { x: 0, z: -205, name: '北門廣場前 文創手作咖啡館' },
      { x: -65.0, z: -80, name: '延平北路 百年茶行王老闆' },
      { x: 65.0, z: -60, name: '重慶南路 兆豐金融總部林襄理' },
      { x: -125.0, z: 10, name: '淡水河堤夕照水岸 街頭藝人' },
      { x: 32.0, z: 60, name: '夜市深處 炭烤香腸攤張阿姨' },
      { x: 125.0, z: 120, name: '東環夜市 觀光美食街舞台' },
      { x: -65.0, z: 180, name: '西門萬年商業大樓 潮牌店長' },
      { x: 65.0, z: 215, name: '南環水岸花園 豪宅陳主委' },
      { x: 0.0, z: 80, name: '中正大道 科技新貴 (開雙黃燈阿法車主)' },
      { x: -32.0, z: -35, name: '文青老巷 手沖咖啡店長' },
      // Expanded Districts Drop-off Points
      { x: -210.0, z: 0, name: '大稻埕碼頭 貨櫃市集韓式炸雞酒吧' },
      { x: -125.0, z: -345, name: '陽明山麓半山腰 景觀溫泉土雞城' },
      { x: 65.0, z: 345, name: '信義都會商圈 101精品旗艦店貴婦' },
      // In front of the temple gate: the temple's own wall (z 108.5 to 121.5) covers its landmark point.
      { x: 210.0, z: 104, name: '松山慈祐宮 香客服務處陳主事' },
      // South of the viewing platform: its base (8.6 m square) covers the landmark point.
      { x: 0.0, z: -411, name: '陽明山冷水坑 觀景台熱血登山客' },
      { x: -65.0, z: 420, name: '世貿展覽大廳 科技展專業Showgirl' },
      // Phase 23 Mega Greater Taipei & Outer River Districts (大台北全域擴張 8 大新外送點)
      { x: -180.0, z: -540, name: '淡水漁人碼頭 情人橋街頭情侶' },
      { x: 80.0, z: -480, name: '士林夜市 豪大大雞排排隊學生' },
      { x: -310.0, z: -120, name: '重新橋跳蚤市場 古玩尋寶老伯' },
      // 14 m north of the park's landmark point: the levee wall there covers the point itself,
      // and the rainbow-ramp bonus launches any rider within 8 m of it.
      { x: -310.0, z: 186, name: '二重疏洪道公園 直排輪滑板教練' },
      { x: -120.0, z: 540, name: '木柵貓空 邀月茶坊品茶泡茶師' },
      { x: 120.0, z: 540, name: '台北動物園 穿山甲館熱血保育員' },
      { x: 310.0, z: 60, name: '台北流行音樂中心 彩排獨立樂團主唱' },
      { x: 310.0, z: -200, name: '南港軟體經貿園區 熬夜加班AI工程師' },
      // Outer neighbourhoods (OuterDistricts.js): one stop inside each new block area
      { x: -310.0, z: -400, name: '三重老公寓五樓 不想下樓的阿嬤' },
      { x: -210.0, z: -300, name: '大稻埕迪化街 南北貨乾貨行老闆娘' },
      { x: 165.0, z: -230, name: '民生社區巷口 遛狗的退休教授' },
      { x: 210.0, z: 300, name: '信義商辦大樓 加班中的業務經理' },
      { x: 310.0, z: -400, name: '南港宵夜街 剛下班的晶片工程師' },
      { x: -60.0, z: -540, name: '北投溫泉巷 泡完湯的阿伯' },
      { x: 60.0, z: 480, name: '木柵文山 考前衝刺的大學生' }
    ];

    dropCoords.forEach((coord, idx) => {
      const beacon = this.createBeacon(coord.x, coord.z, 0xff1744, idx);
      this.scene.add(beacon);

      this.deliveryDestinations.push({
        id: idx,
        name: coord.name,
        pos: new THREE.Vector3(coord.x, 0, coord.z),
        beaconMesh: beacon,
        delivered: false
      });
    });
  }

  createBeacon(x, z, hexColor, customerIdx = -1) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    // Vertical cylinder column
    const cylGeo = new THREE.CylinderGeometry(1.4, 1.4, 6.0, 16, 1, true);
    const cylMat = new THREE.MeshBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      // Front faces only: from outside it reads as a light column, and standing
      // inside it no longer tints the whole screen.
      side: THREE.FrontSide
    });
    const cyl = new THREE.Mesh(cylGeo, cylMat);
    cyl.position.y = 3.0;
    group.add(cyl);

    // Ground target ring
    const ringGeo = new THREE.RingGeometry(0.8, 1.6, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: hexColor, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.05;
    group.add(ring);

    // 3D Live Handoff Progress Ring (expands as player holds stop inside delivery zone)
    const progRingGeo = new THREE.RingGeometry(0.2, 1.55, 28);
    progRingGeo.rotateX(-Math.PI / 2);
    const progRingMat = new THREE.MeshBasicMaterial({
      color: 0x00e676,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });
    const handoffProgressRing = new THREE.Mesh(progRingGeo, progRingMat);
    handoffProgressRing.name = 'handoffProgressRing';
    handoffProgressRing.position.y = 0.065;
    handoffProgressRing.scale.set(0.01, 1, 0.01);
    handoffProgressRing.visible = false;
    group.add(handoffProgressRing);

    // 3D Waiting Customer NPC at Curbside (顧客路邊招手等外送)
    if (customerIdx >= 0) {
      const npc = new THREE.Group();
      npc.name = 'customerNpc';
      npc.position.set(1.75, 0, 0);

      const outfitColors = [
        0x8d6e63, // 0: 文創咖啡館 (Earth barista apron)
        0x5d4037, // 1: 百年茶行王老闆 (Traditional tang vest)
        0x1e293b, // 2: 兆豐金融林襄理 (Navy suit)
        0x0284c7, // 3: 淡水河堤街頭藝人 (Denim jacket + guitar)
        0xd32f2f, // 4: 炭烤香腸攤張阿姨 (Red market apron)
        0xf59e0b, // 5: 觀光美食街舞台 (Stage gold vest)
        0x9333ea, // 6: 西門萬年潮牌店長 (Purple hypebeast hoodie)
        0x0f766e, // 7: 豪宅陳主委 (Emerald polo)
        0x334155, // 8: 科技新貴 (Charcoal blazer)
        0x6d4c41  // 9: 手沖咖啡店長 (Roaster brown)
      ];
      const topColor = outfitColors[customerIdx % outfitColors.length];
      const skinMat = this.factory?.materials?.skin || new THREE.MeshStandardMaterial({ color: 0xffccaa, roughness: 0.6 });
      const topMat = new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.5 });
      const pantsMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.7 });

      // Legs
      [-0.1, 0.1].forEach(lx => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.62, 0.15), pantsMat);
        leg.position.set(lx, 0.31, 0);
        npc.add(leg);
      });

      // Torso
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, 0.22), topMat);
      torso.position.y = 0.88;
      npc.add(torso);

      // Head & Hair
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), skinMat);
      head.position.y = 1.28;
      npc.add(head);

      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.142, 10, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        new THREE.MeshStandardMaterial({ color: customerIdx % 3 === 0 ? 0x3e2723 : 0x1a1a1a, roughness: 0.7 })
      );
      hair.position.y = 1.30;
      npc.add(hair);

      // Left Arm holding Glowing Smartphone (看外送 App 地圖的手機)
      const leftArm = new THREE.Group();
      leftArm.name = 'customerLeftArm';
      leftArm.position.set(-0.24, 1.08, 0);
      const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.42, 0.095), topMat);
      lArmMesh.position.y = -0.18;
      leftArm.add(lArmMesh);

      const phone = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.14, 0.02),
        new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.5 })
      );
      phone.name = 'customerPhone';
      phone.position.set(0.04, -0.38, 0.08);
      phone.rotation.x = -0.6;
      leftArm.add(phone);
      leftArm.rotation.x = -0.55;
      npc.add(leftArm);

      // Right Arm for Waving at Player (向騎士揮手招車)
      const rightArm = new THREE.Group();
      rightArm.name = 'customerRightArm';
      rightArm.position.set(0.24, 1.08, 0);
      const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.44, 0.095), topMat);
      rArmMesh.position.y = -0.18;
      rightArm.add(rArmMesh);
      npc.add(rightArm);

      // Special Role Accessory: Busker Guitar
      if (customerIdx === 3) {
        const guitarBody = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.19, 0.07, 12),
          new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35 })
        );
        guitarBody.rotation.x = Math.PI / 2;
        guitarBody.position.set(0, 0.88, -0.15);
        npc.add(guitarBody);
      }

      // Overhead Floating Order Crystal
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshStandardMaterial({ color: 0xffeb3b, emissive: 0xffab00, emissiveIntensity: 1.4, roughness: 0.2 })
      );
      crystal.name = 'customerOrderCrystal';
      crystal.position.y = 1.78;
      npc.add(crystal);

      group.add(npc);
    }

    return group;
  }

  // 5. Road Patches & Diagonal Speed Bumps (道路管線開挖回填補丁與黃黑斜紋減速丘)
  createRoadPatchesAndBumps() {
    // 5.1 Asphalt excavation road patches
    const patchMat = new THREE.MeshStandardMaterial({
      color: 0x222428,
      roughness: 0.94,
      metalness: 0.05
    });
    const seamMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0a });

    const patches = [
      { x: 1.8, z: -115, w: 2.2, l: 3.6, rot: 0.04 },
      { x: -2.2, z: -35, w: 2.6, l: 4.2, rot: -0.05 },
      { x: 2.4, z: 28, w: 2.0, l: 3.4, rot: 0.03 },
      { x: -1.6, z: 122, w: 2.5, l: 4.6, rot: -0.06 }
    ];

    patches.forEach(p => {
      const patchGroup = new THREE.Group();
      patchGroup.position.set(p.x, 0.021, p.z);
      patchGroup.rotation.y = p.rot;

      // Dark asphalt patch slab
      const slabGeo = new THREE.PlaneGeometry(p.w, p.l);
      slabGeo.rotateX(-Math.PI / 2);
      const slab = new THREE.Mesh(slabGeo, patchMat);
      patchGroup.add(slab);

      // Bitumen perimeter seam tar line
      const seamBorderGeo = new THREE.PlaneGeometry(p.w + 0.16, p.l + 0.16);
      seamBorderGeo.rotateX(-Math.PI / 2);
      const seam = new THREE.Mesh(seamBorderGeo, seamMat);
      seam.position.y = -0.002;
      patchGroup.add(seam);

      this.scene.add(patchGroup);
      this.roadPatches.push({ x: p.x, z: p.z, halfW: p.w / 2, halfL: p.l / 2 });
    });

    // 5.2 Yellow & Black Diagonal Rubber Speed Bumps (黃黑斜紋減速丘)
    let bumpMat;
    try {
      const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
      if (canvas) {
        canvas.width = 128;
        canvas.height = 32;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffea00';
        ctx.fillRect(0, 0, 128, 32);
        ctx.fillStyle = '#1b1b1b';
        for (let x = -32; x < 160; x += 24) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x + 16, 0);
          ctx.lineTo(x - 8, 32);
          ctx.lineTo(x - 24, 32);
          ctx.closePath();
          ctx.fill();
        }
        const bumpTex = new THREE.CanvasTexture(canvas);
        bumpTex.wrapS = THREE.RepeatWrapping;
        bumpTex.repeat.set(3, 1);
        bumpMat = new THREE.MeshStandardMaterial({
          map: bumpTex,
          roughness: 0.6,
          metalness: 0.1
        });
      }
    } catch (_) {}

    if (!bumpMat) {
      bumpMat = new THREE.MeshStandardMaterial({ color: 0xffea00, roughness: 0.6 });
    }

    const bumps = [
      { x: 2.6, z: -45, w: 5.2, l: 0.58 },
      { x: -2.6, z: 65, w: 5.2, l: 0.58 }
    ];

    bumps.forEach(b => {
      const bumpMesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.038, b.l), bumpMat);
      bumpMesh.position.set(b.x, 0.02, b.z);
      this.scene.add(bumpMesh);
      this.speedBumps.push({ x: b.x, z: b.z, halfW: b.w / 2, halfL: b.l / 2 });
    });
  }

  // 6. Street Facilities (阿明機車行自助打氣站 & 酒測臨檢站)
  createStreetFacilities() {
    // 6.1 Uncle Ming's Tire Pitstop
    if (this.factory.createAirCompressor) {
      const airPitstop = this.factory.createAirCompressor();
      airPitstop.position.set(this.airCompressorPos.x, 0, this.airCompressorPos.z);
      this.scene.add(airPitstop);
    }

    // 6.2 Roadside Sobriety Police Checkpoint
    if (this.factory.createSobrietyCheckpoint) {
      const checkpoint = this.factory.createSobrietyCheckpoint();
      checkpoint.position.set(this.sobrietyCheckpointPos.x, 0, this.sobrietyCheckpointPos.z);
      this.scene.add(checkpoint);
    }
  }
}
