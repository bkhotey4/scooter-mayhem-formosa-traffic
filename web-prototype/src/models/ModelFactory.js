// ModelFactory.js - Procedural 3D Low-Poly Taiwanese Assets
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { detailScooter, detailBuilding } from './StreetArt.js';
import { bodyShell, createDetailedCar, createDetailedRider, polishScooter, polishTruck } from './VehicleModels.js';
import { applyMountedRiderOutfit } from '../game/CharacterOutfits.js';

export class ModelFactory {
  constructor() {
    this.materials = this.initMaterials();
  }

  initMaterials() {
    this.asphaltTex = this.createAsphaltCanvasTexture();
    this.tileBeigeTex = this.createTileWallCanvasTexture('#ded5c4', '#a89f8d');
    this.tileTealTex = this.createTileWallCanvasTexture('#7faec4', '#557a8d');
    this.tileBrownTex = this.createTileWallCanvasTexture('#bda387', '#7d6852');
    this.shutterTex = this.createMetalShutterCanvasTexture();

    return {
      asphalt: new THREE.MeshStandardMaterial({ map: this.asphaltTex, roughness: 0.85, metalness: 0.1 }),
      sidewalk: new THREE.MeshStandardMaterial({ color: 0x908c84, roughness: 0.75 }),
      scooterBodyTeal: new THREE.MeshPhysicalMaterial({ color: 0x247e83, roughness: 0.29, metalness: 0.35, clearcoat: 0.85, clearcoatRoughness: 0.18 }),
      scooterBodyYellow: new THREE.MeshStandardMaterial({ color: 0xffb300, roughness: 0.25, metalness: 0.35 }),
      blackPlastic: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.65 }),
      tireRubber: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.95 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.1, metalness: 0.95 }),
      mirrorGlass: new THREE.MeshStandardMaterial({ color: 0x90caf9, roughness: 0.05, metalness: 0.9 }),
      headlight: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffee, emissiveIntensity: 1.5 }),
      taillight: new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xd50000, emissiveIntensity: 1.2 }),
      turnSignal: new THREE.MeshStandardMaterial({ color: 0xff9100, emissive: 0xff6d00, emissiveIntensity: 1.5 }),
      deliveryBox: new THREE.MeshStandardMaterial({ color: 0x00a86b, roughness: 0.3 }),
      deliveryBoxPink: new THREE.MeshStandardMaterial({ color: 0xd81b60, roughness: 0.3 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xf5cda8, roughness: 0.55 }),
      helmetGreen: new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.25 }),
      alphardBlack: new THREE.MeshPhysicalMaterial({ color: 0x243037, roughness: 0.28, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.15 }),
      taxiYellow: new THREE.MeshPhysicalMaterial({ color: 0xdfae35, roughness: 0.32, metalness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
      blueTruck: new THREE.MeshStandardMaterial({ color: 0x1565c0, roughness: 0.35, metalness: 0.3 }),
      metalRoofGreen: new THREE.MeshStandardMaterial({ color: 0x275b29, roughness: 0.6, metalness: 0.2 }),
      metalRoofBlue: new THREE.MeshStandardMaterial({ color: 0x154374, roughness: 0.6, metalness: 0.2 }),
      tileWallBeige: new THREE.MeshStandardMaterial({ map: this.tileBeigeTex, roughness: 0.65 }),
      tileWallTeal: new THREE.MeshStandardMaterial({ map: this.tileTealTex, roughness: 0.65 }),
      tileWallBrown: new THREE.MeshStandardMaterial({ map: this.tileBrownTex, roughness: 0.65 }),
      metalShutter: new THREE.MeshStandardMaterial({ map: this.shutterTex, roughness: 0.45, metalness: 0.65 }),
      potteryRed: new THREE.MeshStandardMaterial({ color: 0xbf360c, roughness: 0.75 }),
      plantGreen: new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.5 }),
      taipowerGreen: new THREE.MeshStandardMaterial({ color: 0x33691e, roughness: 0.55 }),
      // Cast-iron grates are dull; a shiny metal reads as a light tube under bloom.
      metalGutter: new THREE.MeshStandardMaterial({ color: 0x607d8b, roughness: 0.6, metalness: 0.6, envMapIntensity: 0.5 }),
      neonYellow: new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0xffb300, emissiveIntensity: 1.5 }),
      neonRed: new THREE.MeshStandardMaterial({ color: 0xff5252, emissive: 0xd50000, emissiveIntensity: 1.5 }),
      neonCyan: new THREE.MeshStandardMaterial({ color: 0x18ffff, emissive: 0x00e5ff, emissiveIntensity: 1.5 }),
      neonGreen: new THREE.MeshStandardMaterial({ color: 0x69f0ae, emissive: 0x00e676, emissiveIntensity: 1.5 }),
      glassTinted: new THREE.MeshStandardMaterial({ color: 0x0d1b2a, roughness: 0.08, metalness: 0.7, transparent: true, opacity: 0.88 }),
      windowWarm: new THREE.MeshStandardMaterial({ color: 0xffe082, emissive: 0xffb74d, emissiveIntensity: 0.7 })
    };
  }

  // Realistic procedural asphalt road texture
  createAsphaltCanvasTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Base dark asphalt
    ctx.fillStyle = '#1c1f24';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle asphalt speckles & noise
    for (let i = 0; i < 15000; i++) {
      const shade = Math.floor(25 + Math.random() * 35);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5);
    }

    // Faint oil drips / tire streaks
    ctx.fillStyle = 'rgba(10, 10, 10, 0.4)';
    for (let j = 0; j < 12; j++) {
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 20 + Math.random() * 60, 4 + Math.random() * 10);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 42);
    return tex;
  }

  // Authentic Taiwanese Two-Ding-Hang ceramic tile facade
  createTileWallCanvasTexture(baseHex, groutHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = groutHex;
    ctx.fillRect(0, 0, 256, 256);

    const tileW = 60;
    const tileH = 20;
    const gap = 3;

    for (let y = 0; y < 256; y += tileH + gap) {
      const rowIdx = Math.floor(y / (tileH + gap));
      const offsetX = (rowIdx % 2 === 0) ? 0 : tileW / 2;

      for (let x = -tileW; x < 256 + tileW; x += tileW + gap) {
        // Subtle tile color variation
        ctx.fillStyle = baseHex;
        ctx.fillRect(x + offsetX, y, tileW, tileH);

        // Highlight top/left bevel
        ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.fillRect(x + offsetX, y, tileW, 2);
        ctx.fillRect(x + offsetX, y, 2, tileH);

        // Shadow bottom/right
        ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.fillRect(x + offsetX, y + tileH - 2, tileW, 2);
        ctx.fillRect(x + offsetX + tileW - 2, y, 2, tileH);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  // Corrugated commercial metal roll-up door
  createMetalShutterCanvasTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#607d8b';
    ctx.fillRect(0, 0, 128, 256);

    // Ribbed horizontal grooves
    const grooveH = 8;
    for (let y = 0; y < 256; y += grooveH) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(0, y, 128, 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(0, y + 2, 128, 4);
    }

    // Key lock handles
    ctx.fillStyle = '#cfd8dc';
    ctx.fillRect(52, 140, 24, 8);
    ctx.fillStyle = '#111';
    ctx.fillRect(62, 142, 4, 4);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    return tex;
  }

  // Yellow and black diagonal hazard warning stripes texture
  createHazardStripeCanvasTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffd600';
    ctx.fillRect(0, 0, 128, 128);

    ctx.fillStyle = '#212121';
    const stripeW = 24;
    for (let x = -128; x < 256; x += stripeW * 2) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + stripeW, 0);
      ctx.lineTo(x + stripeW + 128, 128);
      ctx.lineTo(x + 128, 128);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 1);
    return tex;
  }

  // Classic Taiwanese Landscape Mural Texture for Taipower Transformer Boxes (台灣經典山水彩繪變電箱)
  createLandscapeMuralCanvasTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, 160);
    sky.addColorStop(0, '#81d4fa');
    sky.addColorStop(1, '#e0f7fa');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 256, 256);

    // Distant Jade Mountains (玉山連峰)
    ctx.fillStyle = '#455a64';
    ctx.beginPath();
    ctx.moveTo(0, 140);
    ctx.lineTo(40, 70);
    ctx.lineTo(90, 110);
    ctx.lineTo(140, 50);
    ctx.lineTo(190, 100);
    ctx.lineTo(240, 65);
    ctx.lineTo(256, 110);
    ctx.lineTo(256, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();

    // Foreground lush green hills (翠綠茶園山丘)
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.moveTo(0, 160);
    ctx.quadraticCurveTo(80, 120, 160, 170);
    ctx.quadraticCurveTo(210, 140, 256, 180);
    ctx.lineTo(256, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();

    // Sun Moon Lake water basin (日月潭碧綠湖水)
    ctx.fillStyle = '#0288d1';
    ctx.fillRect(0, 210, 256, 46);

    // Calligraphy logo banner: "好山好水 台灣電力"
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = '#004d40';
    ctx.fillText('好山好水 台灣電力', 42, 34);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Helper to create text canvas texture for signs and stickers
  createTextTexture(text, bgColor = '#000000', textColor = '#ffffff', fontSize = 32, subtitle = '') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Border
    ctx.strokeStyle = textColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    // Text
    ctx.fillStyle = textColor;
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, subtitle ? canvas.height / 2 - 14 : canvas.height / 2);

    if (subtitle) {
      ctx.font = `bold ${Math.floor(fontSize * 0.5)}px sans-serif`;
      ctx.fillStyle = '#ffeb3b';
      ctx.fillText(subtitle, canvas.width / 2, canvas.height / 2 + 28);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    return texture;
  }

  // 1. Taiwanese 125cc Delivery Scooter (經典勁戰 / 迪爵風格)
  createPlayerScooter({ lights = true } = {}) {
    const scooter = new THREE.Group();

    // Chassis / Footboard
    const deckGeo = new THREE.BoxGeometry(0.55, 0.12, 1.2);
    const deck = new THREE.Mesh(deckGeo, this.materials.blackPlastic);
    deck.position.set(0, 0.35, 0);
    scooter.add(deck);

    // Front Cowl / Fairing
    const cowlGeo = new RoundedBoxGeometry(0.52, 0.68, 0.45, 3, 0.14);
    const cowl = new THREE.Mesh(cowlGeo, this.materials.scooterBodyTeal);
    cowl.name = 'scooterCowl';
    cowl.position.set(0, 0.72, 0.52);
    cowl.rotation.x = -0.22;
    scooter.add(cowl);

    // Front Headlight (Triangular / Modern)
    const lightGeo = new THREE.BoxGeometry(0.28, 0.16, 0.05);
    const headlight = new THREE.Mesh(lightGeo, this.materials.headlight);
    headlight.position.set(0, 0.75, 0.76);
    headlight.rotation.x = -0.22;
    scooter.add(headlight);

    // Real-time Projected Headlight Beam
    const headSpot = new THREE.SpotLight(0xfffaee, 4.0, 38, Math.PI / 5.5, 0.45, 1.2);
    headSpot.position.set(0, 0.75, 0.8);
    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(0, 0.2, 16);
    scooter.add(spotTarget);
    headSpot.target = spotTarget;
    headSpot.castShadow = true;
    if (lights) scooter.add(headSpot);

    // Front Wire Basket for Haomai (國民神車專屬菜籃 + 紅白塑膠袋與青蔥)
    const basket = new THREE.Group();
    basket.name = 'scooterBasket';
    basket.position.set(0, 0.65, 0.78);
    const basketBottom = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.02, 0.22), this.materials.blackPlastic);
    const basketRim = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.22, 0.24), new THREE.MeshStandardMaterial({
      color: 0x333333,
      wireframe: true
    }));
    basketRim.position.set(0, 0.1, 0);
    // Taiwanese Red-White Market Plastic Bag + Fresh Scallions & Cabbage inside basket
    const marketBag = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.5 })
    );
    marketBag.scale.set(1.2, 0.9, 0.9);
    marketBag.position.set(-0.06, 0.09, 0);
    const bagStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.16, 0.19),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 })
    );
    bagStripe.position.set(-0.06, 0.1, 0);
    const cabbage = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.085, 1),
      new THREE.MeshStandardMaterial({ color: 0x66bb6a, roughness: 0.6 })
    );
    cabbage.position.set(0.09, 0.09, 0.02);
    const scallion1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.016, 0.28, 8),
      new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.5 })
    );
    scallion1.position.set(0.08, 0.18, -0.03);
    scallion1.rotation.z = -0.28;
    const scallion2 = scallion1.clone();
    scallion2.position.set(0.04, 0.17, 0.03);
    scallion2.rotation.z = -0.15;
    basket.add(basketBottom, basketRim, marketBag, bagStripe, cabbage, scallion1, scallion2);
    basket.visible = false;
    scooter.add(basket);

    // Turn Signals (Left / Right)
    const sigGeo = new THREE.BoxGeometry(0.08, 0.06, 0.04);
    const sigL = new THREE.Mesh(sigGeo, this.materials.turnSignal);
    sigL.position.set(-0.2, 0.68, 0.74);
    const sigR = new THREE.Mesh(sigGeo, this.materials.turnSignal);
    sigR.position.set(0.2, 0.68, 0.74);
    scooter.add(sigL, sigR);

    // Handlebar & Fork assembly (can rotate when steering)
    const steeringStem = new THREE.Group();
    steeringStem.name = 'steeringStem';
    steeringStem.position.set(0, 0.95, 0.42);

    const barGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.72);
    barGeo.rotateZ(Math.PI / 2);
    const bar = new THREE.Mesh(barGeo, this.materials.blackPlastic);
    steeringStem.add(bar);

    // Instrument Speedometer
    const dashGeo = new THREE.BoxGeometry(0.2, 0.1, 0.15);
    const dash = new THREE.Mesh(dashGeo, this.materials.blackPlastic);
    dash.position.set(0, 0.05, 0);
    dash.rotation.x = 0.5;
    steeringStem.add(dash);

    // 6. Handlebar Smartphone Mount & Turn-by-Turn GPS Navigator (機車龍頭外送導航手機架)
    const phoneMount = new THREE.Group();
    phoneMount.name = 'phoneMount';
    phoneMount.position.set(0.16, 0.12, 0.08); // Right side of handlebar
    phoneMount.rotation.set(-0.35, -0.15, 0); // Angled towards rider's eyes

    // Crab clamp bracket (黑色金屬爪式手機支架)
    const clampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.06, 8),
      this.materials.blackPlastic
    );
    clampBase.position.set(0, -0.04, 0);
    phoneMount.add(clampBase);

    // Phone casing (黑色防摔殼 + 四角防震矽膠包角)
    const caseGeo = new RoundedBoxGeometry(0.09, 0.16, 0.016, 2, 0.004);
    const caseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
    const phoneCase = new THREE.Mesh(caseGeo, caseMat);
    phoneMount.add(phoneCase);

    // Glowing GPS Navigation Screen (動態外送地圖與轉彎箭頭發光螢幕)
    const navScreenGeo = new THREE.PlaneGeometry(0.082, 0.148);
    let navCanvas, navTex;
    try {
      if (typeof document !== 'undefined') {
        navCanvas = document.createElement('canvas');
        navCanvas.width = 128;
        navCanvas.height = 224;
        navTex = new THREE.CanvasTexture(navCanvas);
        navTex.minFilter = THREE.LinearFilter;
      }
    } catch (_) {}

    const navScreenMat = new THREE.MeshBasicMaterial({
      map: navTex || null,
      color: 0x00e5ff
    });
    const navScreen = new THREE.Mesh(navScreenGeo, navScreenMat);
    navScreen.name = 'phoneNavScreen';
    navScreen.position.set(0, 0, 0.009);
    phoneMount.add(navScreen);

    phoneMount.userData = {
      canvas: navCanvas,
      texture: navTex,
      lastArrow: '↑',
      lastDist: 0
    };
    steeringStem.add(phoneMount);

    // Rearview Mirrors (Left / Right)
    [-0.32, 0.32].forEach(xOffset => {
      const mirrorStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.22),
        this.materials.chrome
      );
      mirrorStem.position.set(xOffset, 0.12, 0.02);
      mirrorStem.rotation.z = xOffset > 0 ? -0.25 : 0.25;

      const mirrorGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.02),
        this.materials.mirrorGlass
      );
      mirrorGlass.rotation.x = Math.PI / 2;
      mirrorGlass.position.set(xOffset * 1.15, 0.22, 0.04);
      steeringStem.add(mirrorStem, mirrorGlass);
    });

    scooter.add(steeringStem);

    // Front Wheel & Fork
    const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.12, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const frontWheel = new THREE.Mesh(wheelGeo, this.materials.tireRubber);
    frontWheel.position.set(0, 0.24, 0.7);
    frontWheel.name = 'frontWheel';

    // Front Rim
    const rimGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.13, 8);
    rimGeo.rotateZ(Math.PI / 2);
    const rimFront = new THREE.Mesh(rimGeo, this.materials.chrome);
    frontWheel.add(rimFront);
    scooter.add(frontWheel);

    // Rear Wheel
    const rearWheel = new THREE.Mesh(wheelGeo, this.materials.tireRubber);
    rearWheel.position.set(0, 0.24, -0.6);
    rearWheel.name = 'rearWheel';
    const rimRear = new THREE.Mesh(rimGeo, this.materials.chrome);
    rearWheel.add(rimRear);
    scooter.add(rearWheel);

    // Rear Body & Seat
    const seatBodyGeo = new RoundedBoxGeometry(0.51, 0.35, 0.9, 3, 0.15);
    const seatBody = new THREE.Mesh(seatBodyGeo, this.materials.scooterBodyTeal);
    seatBody.name = 'scooterSeatBody';
    seatBody.position.set(0, 0.58, -0.25);
    scooter.add(seatBody);

    const cushionGeo = new RoundedBoxGeometry(0.46, 0.12, 0.82, 3, 0.055);
    const cushion = new THREE.Mesh(cushionGeo, this.materials.blackPlastic);
    cushion.name = 'scooterSeatCushion';
    cushion.position.set(0, 0.78, -0.25);
    scooter.add(cushion);

    // --- 5 Bespoke Vehicle 3D Body Kits (五款台灣神車專屬立體外觀套件) ---
    // 1. Cygnus 4th Gen Kit: Dual Hawk-Eye LED DRL Brows + Sport Split Grab Horns + Gold Sub-Tank Shocks
    const kitCygnus = new THREE.Group();
    kitCygnus.name = 'vehicleKit_cygnus';
    [-1, 1].forEach(side => {
      const drlBrow = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.026, 0.04),
        this.materials.neonCyan
      );
      drlBrow.position.set(side * 0.15, 0.84, 0.73);
      drlBrow.rotation.z = -side * 0.32;
      kitCygnus.add(drlBrow);

      const grabHorn = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.04, 0.28),
        this.materials.blackPlastic
      );
      grabHorn.position.set(side * 0.21, 0.79, -0.64);
      grabHorn.rotation.y = side * 0.18;
      grabHorn.rotation.x = 0.15;
      kitCygnus.add(grabHorn);

      const goldCanister = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.028, 0.11, 10),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 })
      );
      goldCanister.position.set(side * 0.24, 0.52, -0.44);
      goldCanister.rotation.x = 0.35;
      kitCygnus.add(goldCanister);
    });
    scooter.add(kitCygnus);

    // 2. Haomai 125 Kit: Classic Boxy Handlebar Cowling + Amber Lenses + Wind Handguards
    const kitHaomai = new THREE.Group();
    kitHaomai.name = 'vehicleKit_haomai';
    kitHaomai.visible = false;
    const retroVisor = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.14, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.45 })
    );
    retroVisor.position.set(0, 1.0, 0.46);
    kitHaomai.add(retroVisor);
    [-1, 1].forEach(side => {
      const amberSignal = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.075, 0.04),
        this.materials.turnSignal
      );
      amberSignal.position.set(side * 0.16, 1.0, 0.54);
      kitHaomai.add(amberSignal);
    });
    scooter.add(kitHaomai);

    // 3. Vespa 150 Vintage Kit: Round Chrome Headlamp + Side Chrome Crash Bars + Rear Spare Wheel
    const kitVespa = new THREE.Group();
    kitVespa.name = 'vehicleKit_vespa';
    kitVespa.visible = false;
    const vespaLampHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.085, 0.14, 16),
      this.materials.chrome
    );
    vespaLampHousing.rotation.x = Math.PI / 2;
    vespaLampHousing.position.set(0, 1.04, 0.48);
    const vespaLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.085, 16),
      this.materials.headlight
    );
    vespaLens.position.set(0, 1.04, 0.555);
    kitVespa.add(vespaLampHousing, vespaLens);

    // Rear-mounted Classic Vespa Spare Tire
    const spareTire = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.055, 10, 20),
      this.materials.tireRubber
    );
    spareTire.position.set(0, 0.56, -0.76);
    const spareHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.06, 16),
      this.materials.chrome
    );
    spareHub.rotation.x = Math.PI / 2;
    spareHub.position.set(0, 0.56, -0.76);
    kitVespa.add(spareTire, spareHub);

    [-1, 1].forEach(side => {
      const crashBar = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.016, 8, 18, Math.PI),
        this.materials.chrome
      );
      crashBar.position.set(side * 0.27, 0.52, -0.28);
      crashBar.rotation.y = Math.PI / 2;
      kitVespa.add(crashBar);
    });
    scooter.add(kitVespa);

    // 4. KYMCO Many 110 Kit: Crystal Diamond Halo Bezel + Chrome Passenger Backrest + Pink Underglow
    const kitMany = new THREE.Group();
    kitMany.name = 'vehicleKit_many';
    kitMany.visible = false;
    const crystalHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.135, 0.022, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0xff80ab, emissive: 0xf50057, emissiveIntensity: 1.8 })
    );
    crystalHalo.position.set(0, 0.76, 0.75);
    crystalHalo.rotation.x = -0.22;
    const backrestArch = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.018, 8, 16, Math.PI),
      this.materials.chrome
    );
    backrestArch.position.set(0, 0.84, -0.66);
    backrestArch.rotation.x = -0.25;
    kitMany.add(crystalHalo, backrestArch);
    scooter.add(kitMany);

    // 5. Grandpa LPG Gas Scooter Kit: Heavy-Duty Commercial Front Iron Rack + Work Light + Side Guards
    const kitGas = new THREE.Group();
    kitGas.name = 'vehicleKit_gas_tank';
    kitGas.visible = false;
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x263238, metalness: 0.7, roughness: 0.4 });
    const frontRack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.26), ironMat);
    frontRack.position.set(0, 0.64, 0.78);
    const workLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 14), ironMat);
    workLamp.rotation.x = Math.PI / 2;
    workLamp.position.set(0, 0.82, 0.76);
    kitGas.add(frontRack, workLamp);
    [-1, 1].forEach(side => {
      const sideGuard = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.56), ironMat);
      sideGuard.position.set(side * 0.29, 0.52, -0.35);
      kitGas.add(sideGuard);
    });
    scooter.add(kitGas);

    // 6. Legendary SYM Wolf 125 Motorcycle Kit (野狼傳奇 125 經典檔車套件)
    const kitWolf = new THREE.Group();
    kitWolf.name = 'vehicleKit_wolf125';
    kitWolf.visible = false;
    const wolfSteel = new THREE.MeshStandardMaterial({ color: 0x212121, metalness: 0.85, roughness: 0.2 });
    const chromeMat = this.materials.chrome;
    // Teardrop Tank
    const tankGeo = new THREE.CylinderGeometry(0.18, 0.12, 0.58, 16);
    tankGeo.rotateX(Math.PI / 2);
    const tank = new THREE.Mesh(tankGeo, new THREE.MeshStandardMaterial({ color: 0xb71c1c, metalness: 0.7, roughness: 0.2 }));
    tank.position.set(0, 0.78, 0.08);
    // Tank chrome side badges
    [-0.17, 0.17].forEach(tx => {
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.08, 0.22), chromeMat);
      badge.position.set(tx, 0.78, 0.08);
      kitWolf.add(badge);
    });
    // Retro Round Headlight
    const roundLight = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 16), chromeMat);
    roundLight.rotation.x = Math.PI / 2;
    roundLight.position.set(0, 0.96, 0.76);
    // Exposed Engine Cylinder Block with cooling fins
    const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.32), wolfSteel);
    engineBlock.position.set(0, 0.38, 0.05);
    for (let f = 0; f < 5; f++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.012, 0.36), chromeMat);
      fin.position.set(0, 0.28 + f * 0.05, 0.05);
      kitWolf.add(fin);
    }
    // Twin rear shocks with chrome springs
    [-1, 1].forEach(side => {
      const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.38, 8), chromeMat);
      shock.position.set(side * 0.25, 0.45, -0.45);
      shock.rotation.x = 0.35;
      kitWolf.add(shock);
    });
    // Upswept Megaphone Torpedo Exhaust Pipe
    const pipeGeo = new THREE.CylinderGeometry(0.04, 0.075, 0.78, 12);
    pipeGeo.rotateX(Math.PI / 2);
    const pipe = new THREE.Mesh(pipeGeo, chromeMat);
    pipe.position.set(0.28, 0.28, -0.42);
    pipe.rotation.y = -0.18;
    pipe.rotation.x = 0.14;
    kitWolf.add(tank, roundLight, engineBlock, pipe);
    scooter.add(kitWolf);

    // 7. Classic 50cc 2-Stroke Scooter Kit (經典綠牌買菜小五十 / 菜籃小綿羊套件)
    const kitBreeze = new THREE.Group();
    kitBreeze.name = 'vehicleKit_breeze50';
    kitBreeze.visible = false;
    const basketWhite = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.5 });
    // Front Wire Mesh Shopping Basket
    const basketBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.28), basketWhite);
    basketBox.position.set(0, 0.72, 0.78);
    // Fresh scallions (一把青蔥)
    const scallionMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.6 });
    for (let sc = 0; sc < 3; sc++) {
      const scallion = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.38, 6), scallionMat);
      scallion.position.set(-0.1 + sc * 0.1, 0.82, 0.78);
      scallion.rotation.z = (sc - 1) * 0.18;
      scallion.rotation.x = 0.25;
      kitBreeze.add(scallion);
    }
    // Rolled daily newspaper (報紙捲)
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.9 });
    const newsPaper = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.28, 8), paperMat);
    newsPaper.rotation.z = Math.PI / 2;
    newsPaper.position.set(0.05, 0.76, 0.82);
    // Retro legshield apron trim
    const apronTrim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.55, 0.04), basketWhite);
    apronTrim.position.set(0, 0.55, 0.52);
    // Vintage round chrome rearview mirrors
    [-0.24, 0.24].forEach(mx => {
      const mirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), chromeMat);
      mirrorStem.position.set(mx, 1.15, 0.45);
      const mirrorHead = new THREE.Mesh(new THREE.CircleGeometry(0.055, 12), chromeMat);
      mirrorHead.position.set(mx, 1.25, 0.45);
      mirrorHead.rotation.x = -0.2;
      kitBreeze.add(mirrorStem, mirrorHead);
    });
    kitBreeze.add(basketBox, newsPaper, apronTrim);
    scooter.add(kitBreeze);

    // Exhaust Pipe (Right Side)
    const exhaustGeo = new THREE.CylinderGeometry(0.045, 0.05, 0.65);
    exhaustGeo.rotateX(Math.PI / 2);
    const exhaust = new THREE.Mesh(exhaustGeo, this.materials.chrome);
    exhaust.name = 'scooterExhaust';
    exhaust.position.set(0.26, 0.22, -0.45);
    exhaust.rotation.y = -0.15;
    scooter.add(exhaust);

    // Rear Taillight & Glowing Point Light
    const tailGeo = new THREE.BoxGeometry(0.3, 0.1, 0.05);
    const taillight = new THREE.Mesh(tailGeo, this.materials.taillight.clone());
    taillight.name = 'playerBrakeLamp';
    taillight.position.set(0, 0.65, -0.69);
    scooter.add(taillight);

    const tailLightPoint = new THREE.PointLight(0xff1744, 1.8, 6);
    tailLightPoint.name = 'playerBrakeGlow';
    tailLightPoint.position.set(0, 0.65, -0.75);
    if (lights) scooter.add(tailLightPoint);

    // Mudguard with Retro Idol Decal ("追夢人")
    const mudguardGeo = new THREE.BoxGeometry(0.24, 0.35, 0.02);
    const mudguardTex = this.createTextTexture('追夢人', '#e91e63', '#ffffff', 36, '莫忘初衷');
    const mudguardMat = new THREE.MeshStandardMaterial({ map: mudguardTex, roughness: 0.5 });
    const mudguard = new THREE.Mesh(mudguardGeo, mudguardMat);
    mudguard.name = 'scooterMudguard';
    mudguard.position.set(0, 0.32, -0.76);
    mudguard.rotation.x = -0.15;
    scooter.add(mudguard);

    // VIP Neon Underglow System (底盤霓虹氣氛燈)
    const underglowGroup = new THREE.Group();
    underglowGroup.name = 'scooterUnderglow';
    underglowGroup.position.set(0, 0.08, 0);
    underglowGroup.visible = false;

    // Ground projection glow plane
    const underglowPlaneGeo = new THREE.PlaneGeometry(0.9, 1.6);
    underglowPlaneGeo.rotateX(-Math.PI / 2);
    const underglowPlaneMat = new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const underglowPlane = new THREE.Mesh(underglowPlaneGeo, underglowPlaneMat);
    underglowPlane.name = 'underglowPlane';
    underglowGroup.add(underglowPlane);

    // Chassis LED rail light
    const ledRailMat = new THREE.MeshStandardMaterial({
      color: 0x00ffff,
      emissive: 0x00ffff,
      emissiveIntensity: 0
    });
    const ledRail = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.03, 1.1), ledRailMat);
    ledRail.name = 'underglowStrip';
    ledRail.position.set(0, 0.22, 0);
    underglowGroup.add(ledRail);
    scooter.add(underglowGroup);

    // Rear Cargo Groups (Multi-Cargo Visual System with Dynamic Jiggle & Damage/Melt Sync)
    const cargoMountPivot = new THREE.Group();
    cargoMountPivot.name = 'cargoMountPivot';
    scooter.add(cargoMountPivot);

    // 1. Boba Delivery Box (外送保溫箱 - 經典黑糖珍奶)
    const boxGroup = new THREE.Group();
    boxGroup.name = 'deliveryBox';
    boxGroup.position.set(0, 0.95, -0.55);

    const boxGeo = new RoundedBoxGeometry(0.48, 0.42, 0.48, 2, 0.035);
    const boxTex = this.createTextTexture('黑糖珍奶', '#00a86b', '#ffffff', 32, '★ 極速專送 ★');
    const boxMat = new THREE.MeshStandardMaterial({ map: boxTex, roughness: 0.4 });
    const boxMesh = new THREE.Mesh(boxGeo, boxMat);
    boxMesh.name = 'scooterBoxMesh';
    boxGroup.add(boxMesh);

    const strapGeo = new THREE.BoxGeometry(0.5, 0.02, 0.03);
    const strap1 = new THREE.Mesh(strapGeo, this.materials.blackPlastic);
    strap1.position.set(0, 0.21, 0.12);
    const strap2 = new THREE.Mesh(strapGeo, this.materials.blackPlastic);
    strap2.position.set(0, 0.21, -0.12);
    boxGroup.add(strap1, strap2);
    cargoMountPivot.add(boxGroup);

    // 2. Farm Fresh Egg Crate (紅殼土雞蛋 10顆木框箱 + 破損蛋黃即時視覺反應)
    const eggCrateGroup = new THREE.Group();
    eggCrateGroup.name = 'eggCrateGroup';
    eggCrateGroup.position.set(0, 0.88, -0.55);
    eggCrateGroup.visible = false;

    const crateMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.46), this.materials.potteryRed);
    eggCrateGroup.add(crateMesh);

    // 10 egg spheres (2 rows of 5) + broken yolk puddles when cracked
    const eggGeo = new THREE.SphereGeometry(0.045, 10, 10);
    eggGeo.scale(1, 1.25, 1);
    const eggMat = new THREE.MeshStandardMaterial({ color: 0xf5b041, roughness: 0.35 });
    const yolkMat = new THREE.MeshStandardMaterial({ color: 0xffb300, emissive: 0xff8f00, emissiveIntensity: 0.25, roughness: 0.2 });
    const eggMeshes = [];
    const yolkMeshes = [];
    for (let r = -1; r <= 1; r += 2) {
      for (let c = -2; c <= 2; c++) {
        const egg = new THREE.Mesh(eggGeo, eggMat);
        egg.position.set(r * 0.12, 0.12, c * 0.08);
        eggCrateGroup.add(egg);
        eggMeshes.push(egg);

        const yolk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.015, 8), yolkMat);
        yolk.position.set(r * 0.12, 0.095, c * 0.08);
        yolk.visible = false;
        eggCrateGroup.add(yolk);
        yolkMeshes.push(yolk);
      }
    }
    cargoMountPivot.add(eggCrateGroup);

    // 3. Shaved Ice Mountain (滿料八寶全糖挫冰玻璃大碗 + 草莓/芒果/芋圓/紅豆配料)
    const shavedIceGroup = new THREE.Group();
    shavedIceGroup.name = 'shavedIceGroup';
    shavedIceGroup.position.set(0, 0.85, -0.55);
    shavedIceGroup.visible = false;

    const bowlGeo = new THREE.CylinderGeometry(0.24, 0.14, 0.16, 16);
    const bowlMat = new THREE.MeshStandardMaterial({ color: 0x81d4fa, transparent: true, opacity: 0.75, roughness: 0.1 });
    const bowl = new THREE.Mesh(bowlGeo, bowlMat);
    shavedIceGroup.add(bowl);

    const iceMountainGroup = new THREE.Group();
    iceMountainGroup.name = 'iceMountainGroup';
    const iceConeGeo = new THREE.ConeGeometry(0.22, 0.28, 14);
    const iceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
    const iceCone = new THREE.Mesh(iceConeGeo, iceMat);
    iceCone.position.set(0, 0.2, 0);
    iceMountainGroup.add(iceCone);

    // Condensed milk swirl + mango cubes + taro balls + strawberry top
    const milkSwirl = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.018, 6, 16),
      new THREE.MeshStandardMaterial({ color: 0xfff9c4, roughness: 0.25 })
    );
    milkSwirl.rotation.x = Math.PI / 2;
    milkSwirl.position.set(0, 0.22, 0);
    iceMountainGroup.add(milkSwirl);

    const strawberryTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: 0.3 })
    );
    strawberryTop.position.set(0, 0.35, 0);
    iceMountainGroup.add(strawberryTop);

    const toppingDefs = [
      { pos: [0.11, 0.16, 0.08], col: 0xffb300 },  // Mango cube
      { pos: [-0.11, 0.16, 0.07], col: 0xffb300 }, // Mango cube
      { pos: [0.08, 0.15, -0.1], col: 0xab47bc },  // Taro ball
      { pos: [-0.09, 0.15, -0.09], col: 0x8d6e63 }, // Red bean
      { pos: [0, 0.18, 0.13], col: 0xff7043 }      // Sweet potato ball
    ];
    toppingDefs.forEach(t => {
      const topMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 8, 8),
        new THREE.MeshStandardMaterial({ color: t.col, roughness: 0.4 })
      );
      topMesh.position.set(...t.pos);
      iceMountainGroup.add(topMesh);
    });

    // Red spoon
    const spoon = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.32), this.materials.taillight);
    spoon.position.set(0.12, 0.22, 0.08);
    spoon.rotation.z = -0.35;
    iceMountainGroup.add(spoon);
    shavedIceGroup.add(iceMountainGroup);
    cargoMountPivot.add(shavedIceGroup);

    // 4. Hot Fried Chicken Bag (逢甲大雞排+甜不辣+九層塔+竹籤)
    const friedChickenGroup = new THREE.Group();
    friedChickenGroup.name = 'friedChickenGroup';
    friedChickenGroup.position.set(0, 0.88, -0.55);
    friedChickenGroup.visible = false;

    const bagGeo = new THREE.BoxGeometry(0.38, 0.32, 0.24);
    const bagMat = new THREE.MeshStandardMaterial({ color: 0xd7ccc8, roughness: 0.8 });
    const bag = new THREE.Mesh(bagGeo, bagMat);
    friedChickenGroup.add(bag);

    const cutletGeo = new RoundedBoxGeometry(0.28, 0.24, 0.065, 2, 0.02);
    const cutletMat = new THREE.MeshStandardMaterial({ color: 0xff8f00, roughness: 0.55 });
    const cutlet = new THREE.Mesh(cutletGeo, cutletMat);
    cutlet.position.set(-0.03, 0.16, 0);
    cutlet.rotation.z = 0.15;
    friedChickenGroup.add(cutlet);

    // Fried Taiwanese basil leaves + skewered tempura sticks
    [-0.08, 0.06].forEach((bx, idx) => {
      const basil = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.042, 0),
        new THREE.MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.7 })
      );
      basil.position.set(bx, 0.19, idx === 0 ? 0.05 : -0.05);
      friedChickenGroup.add(basil);
    });
    const skewer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.34, 6),
      new THREE.MeshStandardMaterial({ color: 0xffe082 })
    );
    skewer.position.set(0.11, 0.22, 0.03);
    skewer.rotation.z = -0.22;
    friedChickenGroup.add(skewer);
    cargoMountPivot.add(friedChickenGroup);

    // 5. Dual 20kg LPG Gas Cylinders for "阿公瓦斯車"
    const gasTanksGroup = new THREE.Group();
    gasTanksGroup.name = 'gasTanksGroup';
    gasTanksGroup.position.set(0, 0.85, -0.55);
    gasTanksGroup.visible = false;

    [-0.16, 0.16].forEach(xOff => {
      const tankGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.58, 14);
      const tankMat = new THREE.MeshStandardMaterial({ color: 0x78909c, metalness: 0.4, roughness: 0.4 });
      const tank = new THREE.Mesh(tankGeo, tankMat);
      tank.position.set(xOff, 0.15, 0);

      // Valve knob
      const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08), this.materials.turnSignal);
      valve.position.set(xOff, 0.48, 0);

      // Warning text band
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.12, 14), this.materials.taillight);
      band.position.set(xOff, 0.15, 0);

      gasTanksGroup.add(tank, valve, band);
    });

    // Ratchet yellow tie strap
    const gasStrap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.03, 0.05), this.materials.taxiYellow);
    gasStrap.position.set(0, 0.22, 0.1);
    gasTanksGroup.add(gasStrap);
    cargoMountPivot.add(gasTanksGroup);

    // 6. Taipei Beef Noodles Thermal Takeout (台北紅燒牛肉麵保溫袋與熱湯碗)
    const beefNoodlesGroup = new THREE.Group();
    beefNoodlesGroup.name = 'beefNoodlesGroup';
    beefNoodlesGroup.position.set(0, 0.85, -0.55);
    beefNoodlesGroup.visible = false;

    const thermalBagMat = new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.5 });
    const thermalBag = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.38), thermalBagMat);
    thermalBag.position.y = 0.14;
    beefNoodlesGroup.add(thermalBag);

    const beefBowlMat = new THREE.MeshStandardMaterial({ color: 0xfff9c4, roughness: 0.3 });
    const beefBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.15, 14), beefBowlMat);
    beefBowl.position.set(0, 0.35, 0);
    beefNoodlesGroup.add(beefBowl);

    const brothMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.1 });
    const broth = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 12), brothMat);
    broth.position.set(0, 0.42, 0);
    beefNoodlesGroup.add(broth);

    [-0.04, 0.04].forEach((bx, bi) => {
      const beef = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.04), new THREE.MeshStandardMaterial({ color: 0x4e342e }));
      beef.position.set(bx, 0.44, bi === 0 ? 0.03 : -0.03);
      beefNoodlesGroup.add(beef);
    });
    const scallion = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.015, 0.02), new THREE.MeshStandardMaterial({ color: 0x4caf50 }));
    scallion.position.set(0.01, 0.44, 0);
    beefNoodlesGroup.add(scallion);

    const chopstick = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.015, 0.28), new THREE.MeshStandardMaterial({ color: 0xd7ccc8 }));
    chopstick.position.set(0, 0.45, 0);
    chopstick.rotation.y = 0.35;
    beefNoodlesGroup.add(chopstick);

    cargoMountPivot.add(beefNoodlesGroup);

    // 7. Night Market Crispy Sweet Potato Balls (夜市金黃地瓜球紙袋)
    const sweetPotatoBallsGroup = new THREE.Group();
    sweetPotatoBallsGroup.name = 'sweetPotatoBallsGroup';
    sweetPotatoBallsGroup.position.set(0, 0.85, -0.55);
    sweetPotatoBallsGroup.visible = false;

    const pBag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.22), new THREE.MeshStandardMaterial({ color: 0xffe082, roughness: 0.7 }));
    pBag.position.y = 0.13;
    sweetPotatoBallsGroup.add(pBag);

    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffb300, roughness: 0.35 });
    const purpleMat = new THREE.MeshStandardMaterial({ color: 0x8e24aa, roughness: 0.35 });
    const ballGeo = new THREE.SphereGeometry(0.045, 10, 10);
    const ballPositions = [
      [-0.06, 0.28, -0.04], [0.06, 0.28, -0.04],
      [-0.07, 0.31, 0.03], [0.07, 0.31, 0.03],
      [0, 0.34, 0]
    ];
    ballPositions.forEach(([bx, by, bz], idx) => {
      const ball = new THREE.Mesh(ballGeo, idx % 2 === 0 ? goldMat : purpleMat);
      ball.position.set(bx, by, bz);
      sweetPotatoBallsGroup.add(ball);
    });

    const ballSkewer = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.32, 6), new THREE.MeshStandardMaterial({ color: 0xd7ccc8 }));
    ballSkewer.position.set(0.08, 0.35, 0);
    ballSkewer.rotation.z = -0.3;
    sweetPotatoBallsGroup.add(ballSkewer);

    cargoMountPivot.add(sweetPotatoBallsGroup);

    // Dynamic Cargo Visual Switcher Method
    scooter.setCargoVisual = (cargoType = 'boba', vehicleId = 'cygnus') => {
      if (vehicleId === 'gas_tank') {
        gasTanksGroup.visible = true;
        boxGroup.visible = false;
        eggCrateGroup.visible = false;
        shavedIceGroup.visible = false;
        friedChickenGroup.visible = false;
        beefNoodlesGroup.visible = false;
        sweetPotatoBallsGroup.visible = false;
      } else {
        gasTanksGroup.visible = false;
        boxGroup.visible = (cargoType === 'boba');
        eggCrateGroup.visible = (cargoType === 'eggs');
        shavedIceGroup.visible = (cargoType === 'shaved_ice');
        friedChickenGroup.visible = (cargoType === 'fried_chicken');
        beefNoodlesGroup.visible = (cargoType === 'beef_noodles');
        sweetPotatoBallsGroup.visible = (cargoType === 'sweet_potato_balls');
      }
    };

    scooter.cargoVisuals = {
      eggs: { eggMeshes, yolkMeshes },
      shavedIce: { iceMountainGroup }
    };

    // Real-time 3D Cargo Condition & Physics Reactivity (雞蛋破裂、挫冰融化、貨物過彎顛簸搖晃)
    scooter.syncCargoCondition = (boba, dt = 0.016, rollAngle = 0, bumpJolt = 0, longAccel = 0) => {
      // 1. Physical jiggle on cargoMountPivot
      const targetRoll = -rollAngle * 0.28 + Math.sin(Date.now() * 0.018) * (bumpJolt * 0.25);
      const targetPitch = Math.max(-0.14, Math.min(0.14, -longAccel * 0.008));
      cargoMountPivot.rotation.z = THREE.MathUtils.lerp(cargoMountPivot.rotation.z, targetRoll, Math.min(1, dt * 12));
      cargoMountPivot.rotation.x = THREE.MathUtils.lerp(cargoMountPivot.rotation.x, targetPitch, Math.min(1, dt * 10));
      cargoMountPivot.position.y = THREE.MathUtils.lerp(cargoMountPivot.position.y, Math.min(0.08, bumpJolt * 0.18), Math.min(1, dt * 14));

      if (!boba) return;
      // 2. Egg crate: hide cracked eggs and reveal broken yolk puddles
      const rawIntact = boba.eggsIntact ?? (boba.brokenEggs != null ? eggMeshes.length - boba.brokenEggs : eggMeshes.length);
      const intact = Math.max(0, Math.min(eggMeshes.length, Math.round(rawIntact)));
      for (let i = 0; i < eggMeshes.length; i++) {
        eggMeshes[i].visible = i < intact;
        yolkMeshes[i].visible = i >= intact;
      }
      // 3. Shaved ice mountain: scale height with remaining iceVolume
      const rawIceVol = boba.iceVolume ?? (boba.meltProgress != null ? 100 - boba.meltProgress : 100);
      const iceRatio = Math.max(0.15, Math.min(1, rawIceVol / 100));
      iceMountainGroup.scale.set(0.85 + 0.15 * iceRatio, iceRatio, 0.85 + 0.15 * iceRatio);
    };

    // Rider Character
    const rider = this.createRider();
    rider.position.set(0, 0.78, -0.05);
    rider.name = 'rider';
    scooter.add(rider);

    detailScooter(scooter, this);
    polishScooter(scooter, this);
    return scooter;
  }

  createRider() {
    return createDetailedRider(this);
  }

  updateRiderOutfit(scooterMesh, outfitId) {
    if (!scooterMesh) return;
    const rider = scooterMesh.getObjectByName('rider');
    if (rider) {
      applyMountedRiderOutfit(rider, outfitId);
    }
  }

  // 1.5. Ghost-Cutting Vegetable Market Grandma (菜市場三寶阿嬤 50cc)
  createGrandmaScooter() {
    const scooter = new THREE.Group();
    scooter.userData = {
      type: 'grandma',
      speed: 5.5,
      blinkerOn: true,
      blinkerTimer: 0,
      ghostCutTriggered: false,
      ghostCutProgress: 0,
      laneX: 4.8,
      targetX: -3.5,
      dodgeAwarded: false
    };

    // Body (Old-school mint green/pastel 50cc)
    const cowlMat = new THREE.MeshStandardMaterial({ color: 0x80cbc4, roughness: 0.4 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 1.0), this.materials.blackPlastic);
    deck.position.set(0, 0.3, 0);
    scooter.add(deck);

    const cowl = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.58, 0.38, 2, 0.1), cowlMat);
    cowl.position.set(0, 0.65, 0.42);
    scooter.add(cowl);

    const seat = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.28, 0.72, 2, 0.1), cowlMat);
    seat.position.set(0, 0.55, -0.22);
    const cushion = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.1, 0.66, 2, 0.05), this.materials.blackPlastic);
    cushion.position.set(0, 0.72, -0.22);
    scooter.add(seat, cushion);

    // Front Wheel & Rear Wheel
    const wheelGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.1, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const fw = new THREE.Mesh(wheelGeo, this.materials.tireRubber);
    fw.position.set(0, 0.2, 0.58);
    const rw = new THREE.Mesh(wheelGeo, this.materials.tireRubber);
    rw.position.set(0, 0.2, -0.5);
    scooter.add(fw, rw);

    // Front Vegetable Wire Basket (大菜籃)
    const basketGroup = new THREE.Group();
    basketGroup.position.set(0, 0.65, 0.65);
    const basketMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.22), new THREE.MeshStandardMaterial({
      color: 0x222222,
      wireframe: true
    }));
    basketGroup.add(basketMesh);

    // Green Leeks / Scallions (青蔥)
    const leekMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.6 });
    const leek1 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35), leekMat);
    leek1.position.set(-0.06, 0.12, 0.02);
    leek1.rotation.z = 0.25;
    const leek2 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.32), leekMat);
    leek2.position.set(0.04, 0.12, -0.02);
    leek2.rotation.z = -0.2;
    basketGroup.add(leek1, leek2);

    // Orange Carrot (紅蘿蔔)
    const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22, 8), new THREE.MeshStandardMaterial({ color: 0xff6d00 }));
    carrot.position.set(0.08, 0.08, 0.04);
    carrot.rotation.x = -0.3;
    basketGroup.add(carrot);
    scooter.add(basketGroup);

    // Blinking Right Turn Signal (右轉燈恆閃)
    const blinkerGeo = new THREE.SphereGeometry(0.04, 8, 8);
    const blinkerR = new THREE.Mesh(blinkerGeo, this.materials.turnSignal);
    blinkerR.position.set(0.18, 0.62, 0.62);
    scooter.add(blinkerR);
    scooter.userData.blinkerR = blinkerR;
    blinkerR.name = 'blinker';

    // Grandma Rider
    const grandma = new THREE.Group();
    grandma.position.set(0, 0.72, -0.08);

    // Floral purple cardigan
    const torso = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.44, 0.22, 2, 0.06), new THREE.MeshStandardMaterial({
      color: 0x7b1fa2,
      roughness: 0.8
    }));
    torso.position.set(0, 0.22, 0);
    grandma.add(torso);

    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), this.materials.skin);
    head.position.set(0, 0.52, 0.06);
    grandma.add(head);

    // Watermelon green helmet + Tinted Anti-UV Sun Visor Shield (阿嬤防曬遮陽大面罩)
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), this.materials.helmetGreen);
    helmet.position.set(0, 0.54, 0.06);
    grandma.add(helmet);

    const sunVisor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.138, 0.148, 0.14, 12, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
      this.materials.glassTinted
    );
    sunVisor.position.set(0, 0.50, 0.09);
    sunVisor.name = 'grandmaSunVisor';
    grandma.add(sunVisor);

    // Grey hair bun peeking out behind
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshStandardMaterial({ color: 0xcccccc }));
    bun.position.set(0, 0.48, -0.06);
    grandma.add(bun);

    // Floral Pink Handlebar Sun-Protection Mitts (阿嬤花布防曬手把套)
    const mittMat = new THREE.MeshStandardMaterial({ color: 0xec407a, roughness: 0.7 });
    [-0.22, 0.22].forEach(mx => {
      const mitt = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.10, 0.18, 2, 0.03), mittMat);
      mitt.position.set(mx, 0.88, 0.36);
      scooter.add(mitt);
    });

    // Rear Red Plastic Market Crate with Pineapple (後座紅塑膠菜籃與旺來鳳梨)
    const rearCrate = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.18, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.6 })
    );
    rearCrate.position.set(0, 0.82, -0.46);
    const pineapple = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfbc02d, roughness: 0.5 })
    );
    pineapple.scale.set(1, 1.35, 1);
    pineapple.position.set(0, 0.94, -0.46);
    scooter.add(rearCrate, pineapple);

    scooter.add(grandma);
    return scooter;
  }

  // 1.6. Giant Road Puddle (暴雨深水坑 - 乘風破浪水花秀)
  createWaterPuddle() {
    const puddle = new THREE.Group();
    puddle.userData = { type: 'puddle', radius: 2.2, active: true };

    const geo = new THREE.CircleGeometry(2.0, 16);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x102027,
      roughness: 0.08,
      metalness: 0.85,
      transparent: true,
      opacity: 0.82
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.025;
    mesh.scale.set(1.4, 1, 1.8);
    puddle.add(mesh);

    // Subtle ripple ring
    const ringGeo = new THREE.RingGeometry(1.2, 1.35, 16);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x4fc3f7, transparent: true, opacity: 0.4 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.03;
    ring.scale.set(1.4, 1, 1.8);
    puddle.add(ring);

    return puddle;
  }

  // 2. Double-Parked Alphard / VIP Van (違停阿法神車 - 會突開車門)
  createAlphardVan() {
    return createDetailedCar(this, 'van');
  }

  // 3. Taiwanese Yellow Taxi (台灣大車隊 小黃)
  createTaxi() {
    return createDetailedCar(this, 'taxi');
  }

  // 4. Blue Small Truck (中華菱利小藍卡車 - 發財車)
  createBlueTruck() {
    const truck = new THREE.Group();
    truck.userData = { type: 'truck' };

    // Blue Cab
    const cabGeo = new RoundedBoxGeometry(1.65, 1.3, 1.4, 3, 0.15);
    const cab = new THREE.Mesh(cabGeo, this.materials.blueTruck);
    cab.position.set(0, 0.95, 1.1);
    truck.add(cab);

    // Windshield
    const wsGeo = new THREE.BoxGeometry(1.5, 0.55, 0.05);
    const ws = new THREE.Mesh(wsGeo, this.materials.glassTinted);
    ws.position.set(0, 1.1, 1.81);
    truck.add(ws);

    // Flatbed (Wooden / Galvanized)
    const bedGeo = new THREE.BoxGeometry(1.75, 0.35, 2.6);
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.8 });
    const bed = new THREE.Mesh(bedGeo, bedMat);
    bed.position.set(0, 0.6, -0.8);
    truck.add(bed);

    // Cargo on truck: Gas cylinders (瓦斯桶)
    [-0.45, 0.45].forEach((x, i) => {
      [-0.8, -0.2, 0.4].forEach((z, j) => {
        const gasGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.65, 10);
        const gasMat = new THREE.MeshStandardMaterial({ color: (i + j) % 2 === 0 ? 0x90a4ae : 0xd32f2f, roughness: 0.5 });
        const gas = new THREE.Mesh(gasGeo, gasMat);
        gas.position.set(x, 1.1, z);
        truck.add(gas);
      });
    });

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.24, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    [
      [-0.85, 0.35, 1.1], [0.85, 0.35, 1.1],
      [-0.88, 0.35, -1.0], [0.88, 0.35, -1.0]
    ].forEach(pos => {
      const w = new THREE.Mesh(wheelGeo, this.materials.tireRubber);
      w.position.set(...pos);
      truck.add(w);
    });

    polishTruck(truck, this);
    return truck;
  }

  // 6. Taiwanese Black Dog (正宗台灣土狗/小黑狗 - 胸前白毛與鐮刀尾)
  createBlackDog() {
    const dog = new THREE.Group();
    dog.userData = { type: 'dog', state: 'idle', barkTimer: 0 };

    const dogMat = new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.75 });
    const whiteChestMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.8 });

    // Sculpted Muscular Chest & Torso
    const bodyGeo = new RoundedBoxGeometry(0.26, 0.30, 0.62, 3, 0.08);
    const body = new THREE.Mesh(bodyGeo, dogMat);
    body.position.set(0, 0.36, 0);
    dog.add(body);

    // Iconic Formosan Mountain Dog White Crescent Chest Blaze (胸前V字白毛)
    const chestBlaze = new THREE.Mesh(
      new RoundedBoxGeometry(0.16, 0.18, 0.06, 2, 0.02),
      whiteChestMat
    );
    chestBlaze.position.set(0, 0.34, 0.30);
    chestBlaze.name = 'dogChestBlaze';
    dog.add(chestBlaze);

    // Head with pointy triangular ears
    const headGeo = new RoundedBoxGeometry(0.21, 0.22, 0.25, 3, 0.06);
    const head = new THREE.Mesh(headGeo, dogMat);
    head.position.set(0, 0.53, 0.32);
    dog.add(head);

    // Snout & Panting Pink Tongue
    const snoutGeo = new RoundedBoxGeometry(0.12, 0.1, 0.16, 2, 0.03);
    const snout = new THREE.Mesh(snoutGeo, dogMat);
    snout.position.set(0, 0.48, 0.48);
    dog.add(snout);

    const tongue = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.02, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xf06292, roughness: 0.4 })
    );
    tongue.position.set(0, 0.43, 0.54);
    tongue.rotation.x = 0.35;
    dog.add(tongue);

    // Glowing Amber Eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffb300 });
    [-0.065, 0.065].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeMat);
      eye.position.set(ex, 0.56, 0.44);
      dog.add(eye);
    });

    // Red Collar with Golden Bell (紅項圈與金鈴鐺)
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.045, 0.23), new THREE.MeshStandardMaterial({ color: 0xe53935 }));
    collar.position.set(0, 0.44, 0.25);
    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.7, roughness: 0.2 })
    );
    bell.position.set(0, 0.40, 0.37);
    dog.add(collar, bell);

    // Pointed Ears (立耳)
    [-0.08, 0.08].forEach(x => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 5), dogMat);
      ear.position.set(x, 0.67, 0.28);
      dog.add(ear);
    });

    // Sickle Tail (台灣土狗招牌鐮刀尾)
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, 0.28, 8), dogMat);
    tail.position.set(0, 0.48, -0.38);
    tail.rotation.x = -0.65;
    tail.name = 'tail';
    dog.add(tail);

    // Legs
    [-0.1, 0.1].forEach(x => {
      [-0.2, 0.2].forEach(z => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.26, 8), dogMat);
        leg.position.set(x, 0.13, z);
        dog.add(leg);
      });
    });

    return dog;
  }

  // 7. Shophouse Building with Arcade (透天厝騎樓店面、冷氣、鐵皮屋頂、霓虹招牌)
  createTaiwanBuilding(width = 12, height = 16, depth = 14, signText = '五十嵐', signSub = '正宗奶茶') {
    const building = new THREE.Group();

    // Random tile color
    const tileMats = [this.materials.tileWallBeige, this.materials.tileWallTeal, this.materials.tileWallBrown];
    const wallMat = tileMats[Math.floor(Math.random() * tileMats.length)];

    // Main Upper Floors (2F ~ 4F)
    const upperGeo = new THREE.BoxGeometry(width, height - 4.5, depth);
    const upper = new THREE.Mesh(upperGeo, wallMat);
    upper.position.set(0, (height - 4.5) / 2 + 4.5, 0);
    building.add(upper);

    // Ground Floor Arcade (騎樓 - Walkway with pillars)
    const backWallGeo = new THREE.BoxGeometry(width, 4.5, depth - 4);
    const backWall = new THREE.Mesh(backWallGeo, wallMat);
    backWall.position.set(0, 2.25, -2);
    building.add(backWall);

    // Roll-up Iron Door (鐵捲門) on Ground Floor with textured corrugated lines
    const shutterGeo = new THREE.BoxGeometry(width - 1.5, 3.8, 0.1);
    const shutter = new THREE.Mesh(shutterGeo, this.materials.metalShutter);
    shutter.position.set(0, 1.9, 0.05);
    building.add(shutter);

    // Arcade Columns (騎樓柱子)
    const colGeo = new THREE.BoxGeometry(0.8, 4.5, 0.8);
    [-width / 2 + 0.6, width / 2 - 0.6].forEach(x => {
      const col = new THREE.Mesh(colGeo, wallMat);
      col.position.set(x, 2.25, depth / 2 - 0.4);
      building.add(col);
    });

    // Rooftop Corrugated Iron Addition (頂樓鐵皮加蓋 - 經典台味綠/藍)
    const roofColorMat = Math.random() > 0.5 ? this.materials.metalRoofGreen : this.materials.metalRoofBlue;
    const roofAdditionGeo = new THREE.BoxGeometry(width - 1.5, 3.5, depth - 2);
    const roofAddition = new THREE.Mesh(roofAdditionGeo, roofColorMat);
    roofAddition.position.set(0, height + 1.75, 0);
    building.add(roofAddition);

    // Corrugated Pitched Roof
    const roofGableGeo = new THREE.ConeGeometry((width - 1.2) * 0.7, 1.8, 4);
    roofGableGeo.rotateY(Math.PI / 4);
    const pitchedRoof = new THREE.Mesh(roofGableGeo, roofColorMat);
    pitchedRoof.position.set(0, height + 3.5 + 0.9, 0);
    pitchedRoof.scale.set(1, 1, (depth - 2) / (width - 1.5));
    building.add(pitchedRoof);

    // AC Outdoor Compressor Unit on balcony with water drop potential (冷氣室外機)
    const acGeo = new THREE.BoxGeometry(1.0, 0.7, 0.45);
    const acMat = new THREE.MeshStandardMaterial({ color: 0xdcdcdc, roughness: 0.6 });
    const ac = new THREE.Mesh(acGeo, acMat);
    ac.position.set(width * 0.25, 8.5, depth / 2 + 0.25);
    ac.name = 'acUnit';
    building.add(ac);

    // Warm illuminated window panes & Traditional Iron Window Grilles (鐵窗花)
    for (let f = 1; f <= 2; f++) {
      [-width * 0.25, width * 0.25].forEach(x => {
        // Warm interior light pane
        const winPane = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), this.materials.windowWarm);
        winPane.position.set(x, 6 + f * 3.8, depth / 2 + 0.05);
        building.add(winPane);

        // Security Grille
        const grilleGeo = new THREE.BoxGeometry(2.4, 1.8, 0.15);
        const grilleMat = new THREE.MeshStandardMaterial({ color: 0x263238, wireframe: true });
        const grille = new THREE.Mesh(grilleGeo, grilleMat);
        grille.position.set(x, 6 + f * 3.8, depth / 2 + 0.12);
        building.add(grille);
      });
    }

    // Protruding Vertical Neon Signboard (經典台灣懸掛直立招牌)
    if (signText) {
      const signGeo = new THREE.BoxGeometry(0.3, 4.4, 1.5);
      const signTex = this.createTextTexture(signText, '#d50000', '#ffeb3b', 28, signSub);
      const signMat = new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: 0xff1744,
        emissiveIntensity: 0.65,
        roughness: 0.25
      });
      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(width / 2 + 0.15, 7.5, depth / 2 - 1.5);
      building.add(sign);

      // Support metal bracket
      const bracketGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.2);
      bracketGeo.rotateZ(Math.PI / 2);
      const bracket = new THREE.Mesh(bracketGeo, this.materials.chrome);
      bracket.position.set(width / 2 + 0.6, 9.2, depth / 2 - 1.5);
      building.add(bracket);
    }

    detailBuilding(building, this, width, height, depth, signText, signSub);
    return building;
  }

  // 8. Sidewalk & Alley Clutter (盆栽陣、台電變電箱、紅色瓦斯桶、三角錐)
  createTaipowerBox() {
    const box = new THREE.Group();
    box.userData = { type: 'transformerBox' };

    const bodyGeo = new THREE.BoxGeometry(1.2, 1.4, 0.75);
    const tex = this.createTextTexture('台電高壓電', '#2e7d32', '#ffeb3b', 26, '危險勿近');
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
    const mesh = new THREE.Mesh(bodyGeo, mat);
    mesh.position.set(0, 0.7, 0);
    box.add(mesh);

    // Concrete base
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.2, 0.9), this.materials.sidewalk);
    base.position.set(0, 0.1, 0);
    box.add(base);

    return box;
  }

  createFlowerPots() {
    const group = new THREE.Group();
    group.userData = { type: 'flowerPots' };

    // Clustered Taiwanese red plastic pots with leafy plants (佔地為王盆栽陣)
    [-0.45, 0, 0.45].forEach((x, i) => {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.35, 8), this.materials.potteryRed);
      pot.position.set(x, 0.18, (i % 2) * 0.15);
      group.add(pot);

      const plant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), this.materials.plantGreen);
      plant.position.set(x, 0.5, (i % 2) * 0.15);
      group.add(plant);
    });

    return group;
  }

  // 9. Metal Storm Drain Gutter Cover (水溝蓋 - 水溝蓋跑法專用加速區)
  createGutterCover(length = 4) {
    const gutter = new THREE.Group();
    gutter.userData = { type: 'gutterCover' };

    const geo = new THREE.BoxGeometry(0.7, 0.05, length);
    const mesh = new THREE.Mesh(geo, this.materials.metalGutter);
    mesh.position.set(0, 0.02, 0);
    gutter.add(mesh);

    // Grate slits
    const numSlits = Math.floor(length * 3);
    for (let i = 0; i < numSlits; i++) {
      const slit = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.06, 0.08),
        this.materials.blackPlastic
      );
      slit.position.set(0, 0.03, -length / 2 + 0.2 + i * 0.32);
      gutter.add(slit);
    }

    return gutter;
  }

  // 10. Two-Stage Left Turn Waiting Box (機車待轉區 + 3D 貓眼反光釘與導引光框)
  createScooterWaitingBox() {
    const box = new THREE.Group();
    const planeGeo = new THREE.PlaneGeometry(2.8, 2.8);
    planeGeo.rotateX(-Math.PI / 2);

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, 236, 236);

    // Text "機車待轉區"
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('機車待轉區', 128, 140);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(planeGeo, mat);
    mesh.position.set(0, 0.03, 0);
    box.add(mesh);

    // 3D Reflective Cat's-Eye Road Studs at 4 Corners (路面反光貓眼石)
    const studsGroup = new THREE.Group();
    studsGroup.name = 'roadStuds';
    const studMat = new THREE.MeshStandardMaterial({
      color: 0xffea00,
      emissive: 0xffab00,
      emissiveIntensity: 1.5,
      metalness: 0.6,
      roughness: 0.2
    });
    [-1.32, 1.32].forEach(sx => {
      [-1.32, 1.32].forEach(sz => {
        const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.035, 8), studMat);
        stud.position.set(sx, 0.04, sz);
        studsGroup.add(stud);
      });
    });
    box.add(studsGroup);

    // Subtle Glowing Cyan Hologram Perimeter Frame (待轉區霓虹導引框)
    const holoGeo = new THREE.RingGeometry(1.75, 1.88, 4);
    holoGeo.rotateX(-Math.PI / 2);
    holoGeo.rotateZ(Math.PI / 4);
    const holo = new THREE.Mesh(
      holoGeo,
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    holo.name = 'waitingBoxHolo';
    holo.position.y = 0.045;
    box.add(holo);

    return box;
  }

  // 11. Speed Trap Camera Pole (科技執法測速照相機桿)
  createSpeedCamera() {
    const group = new THREE.Group();
    group.userData = { type: 'speedCamera', flashed: false };

    // Pole with yellow & grey stripes
    const poleGeo = new THREE.CylinderGeometry(0.18, 0.18, 4.5, 12);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x455a64, roughness: 0.5 });
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(0, 2.25, 0);
    group.add(pole);

    // Yellow warning stripes on pole
    [-0.8, -0.2, 0.4, 1.0].forEach(y => {
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.25, 12),
        new THREE.MeshStandardMaterial({ color: 0xfbc02d, roughness: 0.4 })
      );
      stripe.position.set(0, 2.25 + y, 0);
      group.add(stripe);
    });

    // Camera Box on top
    const boxGeo = new THREE.BoxGeometry(0.7, 0.9, 0.6);
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.4 });
    const box = new THREE.Mesh(boxGeo, boxMat);
    box.position.set(0, 4.8, 0);
    group.add(box);

    // Twin Radar / Camera Lenses
    [-0.16, 0.16].forEach(x => {
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.12, 12),
        new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.8, roughness: 0.2 })
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(x, 4.85, 0.32);
      group.add(lens);
    });

    // Camera Flash Light (Emissive)
    const flashMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.45, 0.25),
      new THREE.MeshBasicMaterial({ color: 0xffffff, visible: false })
    );
    flashMesh.position.set(0, 5.1, 0.32);
    flashMesh.name = 'flashMesh';
    group.add(flashMesh);

    // Warning sign plate: "前有測速照相 請減速慢行"
    const signTex = this.createTextTexture('前有測速', '#ffeb3b', '#d50000', 36, '限速 60');
    const signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.5, 0.05),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    signMesh.position.set(0, 3.6, 0.25);
    group.add(signMesh);

    return group;
  }

  // 12. Citizen Snitch NPC (檢舉魔人 - 隱蔽變電箱後方、專業長焦大砲鏡頭、開單紀錄本)
  createCitizenSnitch() {
    const snitch = new THREE.Group();
    snitch.userData = { type: 'snitch', flashTimer: 0 };

    // 1. Miniature Taipower Green Transformer Box (經典台電綠色變電箱掩蔽物)
    const boxGroup = new THREE.Group();
    boxGroup.name = 'taipowerBox';
    boxGroup.position.set(-0.48, 0, 0.1);

    // Concrete Foundation
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9e9e9e, roughness: 0.9 });
    const concreteBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.58), concreteMat);
    concreteBase.position.set(0, 0.08, 0);
    boxGroup.add(concreteBase);

    // Dark Green Metal Transformer Body
    const transformerMat = new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.6, metalness: 0.3 });
    const transformerBody = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.88, 0.48), transformerMat);
    transformerBody.position.set(0, 0.6, 0);
    boxGroup.add(transformerBody);

    // Yellow Hazard Warning Decal ("有電危險")
    const hazardTex = this.createTextTexture('⚡ 有電危險', '#fbc02d', '#b71c1c', 28, '小心感電');
    const hazardPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.18, 0.02),
      new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.4 })
    );
    hazardPlate.position.set(0, 0.72, 0.25);
    boxGroup.add(hazardPlate);
    snitch.add(boxGroup);

    // 2. Crouching Spy Body (半蹲潛伏姿態)
    const personGroup = new THREE.Group();
    personGroup.name = 'snitchPerson';
    personGroup.position.set(0.12, 0, 0);

    // Torso in High-Vis Orange/Yellow Vest (反光背心 - 往前傾斜)
    const torsoGeo = new THREE.BoxGeometry(0.36, 0.52, 0.25);
    const torsoMat = new THREE.MeshStandardMaterial({ color: 0xff6d00, roughness: 0.5 });
    const torso = new THREE.Mesh(torsoGeo, torsoMat);
    torso.position.set(0, 0.82, 0);
    torso.rotation.x = 0.18; // Crouched lean
    personGroup.add(torso);

    // Reflective stripes on vest
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.37, 0.08, 0.26),
      new THREE.MeshStandardMaterial({ color: 0xeeff41, emissive: 0xaeea00, emissiveIntensity: 0.5 })
    );
    stripe.position.set(0, 0.82, 0);
    stripe.rotation.x = 0.18;
    personGroup.add(stripe);

    // Head with Bucket Hat (遮陽漁夫帽)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), this.materials.skin);
    head.position.set(0, 1.2, 0.08);
    personGroup.add(head);

    const hat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.18, 0.1, 12),
      new THREE.MeshStandardMaterial({ color: 0x4e342e })
    );
    hat.position.set(0, 1.29, 0.08);
    personGroup.add(hat);

    // 3. Telephoto Zoom Lens DSLR Camera (長焦打鳥大砲鏡頭)
    const camGeo = new THREE.BoxGeometry(0.2, 0.14, 0.12);
    const cam = new THREE.Mesh(camGeo, this.materials.blackPlastic);
    cam.position.set(0, 1.05, 0.32);
    personGroup.add(cam);

    // White Telephoto Lens Barrel with Zoom Rings
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.26, 12), new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.3 }));
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 1.05, 0.48);
    personGroup.add(lens);

    // Red lens ring & hood
    const lensHood = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.08, 12), this.materials.blackPlastic);
    lensHood.rotation.x = Math.PI / 2;
    lensHood.position.set(0, 1.05, 0.63);
    personGroup.add(lensHood);

    // Red Blinking REC Tally LED
    const recLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff1744 })
    );
    recLed.name = 'snitchRecLed';
    recLed.position.set(0.06, 1.13, 0.35);
    personGroup.add(recLed);

    // Camera flash bulb
    const flashBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff, visible: false })
    );
    flashBulb.position.set(-0.05, 1.14, 0.36);
    flashBulb.name = 'flashBulb';
    personGroup.add(flashBulb);

    // 4. Yellow Violation Citation Notepad (黃色違規檢舉開單筆記本)
    const notepadGroup = new THREE.Group();
    notepadGroup.name = 'snitchNotepad';
    notepadGroup.position.set(-0.22, 0.76, 0.15);
    notepadGroup.rotation.set(0.2, 0.4, -0.3);

    const padBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.02), new THREE.MeshStandardMaterial({ color: 0x5d4037 }));
    const padPaper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.022), new THREE.MeshStandardMaterial({ color: 0xffeb3b }));
    notepadGroup.add(padBase, padPaper);
    personGroup.add(notepadGroup);

    // Crouched Legs (微蹲雙腿)
    [-0.1, 0.1].forEach(x => {
      const upperLeg = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.34, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x37474f })
      );
      upperLeg.position.set(x, 0.46, -0.04);
      upperLeg.rotation.x = 0.35;

      const lowerLeg = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.34, 0.13),
        new THREE.MeshStandardMaterial({ color: 0x263238 })
      );
      lowerLeg.position.set(x, 0.18, 0.05);
      lowerLeg.rotation.x = -0.25;

      personGroup.add(upperLeg, lowerLeg);
    });

    snitch.add(personGroup);
    return snitch;
  }

  // 13. Temple Fair Palanquin (宮廟陣頭神轎 - 雕花金柱、紅燈籠與香爐)
  createTempleParade() {
    const parade = new THREE.Group();
    parade.userData = { type: 'templeParade', swayTimer: 0 };

    // Wooden Palanquin Base (紅金雕花神轎)
    const baseGeo = new RoundedBoxGeometry(1.55, 1.05, 1.55, 3, 0.08);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.35, metalness: 0.15 });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.set(0, 1.25, 0);
    parade.add(base);

    // 4 Carved Golden Dragon Corner Pillars (四根盤龍金柱)
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.7, roughness: 0.22 });
    [[-0.72, -0.72], [0.72, -0.72], [-0.72, 0.72], [0.72, 0.72]].forEach(([px, pz]) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.25, 10), goldMat);
      col.position.set(px, 1.32, pz);
      parade.add(col);
    });

    // Golden Temple Roof & Lotus Finial
    const roofGeo = new THREE.ConeGeometry(1.45, 0.78, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, goldMat);
    roof.position.set(0, 2.18, 0);
    parade.add(roof);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), goldMat);
    finial.position.set(0, 2.62, 0);
    parade.add(finial);

    // 4 Hanging Festive Red Temple Lanterns (四角宮廟紅燈籠)
    const lanternGroup = new THREE.Group();
    lanternGroup.name = 'templeLanterns';
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xff1744,
      emissive: 0xd50000,
      emissiveIntensity: 1.4,
      roughness: 0.3
    });
    [[-0.88, -0.88], [0.88, -0.88], [-0.88, 0.88], [0.88, 0.88]].forEach(([lx, lz]) => {
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), lanternMat);
      lantern.scale.set(0.85, 1.25, 0.85);
      lantern.position.set(lx, 1.78, lz);
      lanternGroup.add(lantern);
    });
    parade.add(lanternGroup);

    // 3D Bronze Incense Burner with Glowing Incense Sticks at Front (神轎前青銅香爐與清香)
    const burner = new THREE.Group();
    burner.name = 'incenseBurner';
    burner.position.set(0, 1.25, 0.86);
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.13, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.75, roughness: 0.25 })
    );
    burner.add(pot);
    [-0.04, 0, 0.04].forEach(ix => {
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6),
        new THREE.MeshStandardMaterial({ color: 0xd50000 })
      );
      stick.position.set(ix, 0.14, 0);
      const tip = new THREE.Mesh(
        new THREE.SphereGeometry(0.015, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xff6d00 })
      );
      tip.position.set(ix, 0.25, 0);
      burner.add(stick, tip);
    });
    parade.add(burner);

    // Carrying Poles (兩根長木槓)
    [-0.6, 0.6].forEach(x => {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 4.8),
        new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.6 })
      );
      pole.rotation.x = Math.PI / 2;
      pole.position.set(x, 0.85, 0);
      parade.add(pole);
    });

    // Temple Banner Flags (天上聖母 / 境內平安)
    const flagTex = this.createTextTexture('天上聖母', '#ffd600', '#d50000', 32, '境內平安');
    const flagMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 1.4),
      new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide })
    );
    flagMesh.position.set(0.9, 2.2, 0.8);
    parade.add(flagMesh);

    return parade;
  }

  // 14. Red Firecracker Roll (大地雷紅色滾筒鞭炮 + 立體炮竹串與引線火花)
  createFirecrackers(length = 8) {
    const group = new THREE.Group();
    group.userData = { type: 'firecrackers', exploded: false };

    // Red firecracker strip along ground
    const geo = new THREE.BoxGeometry(0.8, 0.06, length);
    const mat = new THREE.MeshStandardMaterial({ color: 0xd50000, roughness: 0.65 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0.03, 0);
    group.add(mesh);

    // 3D Cylindrical Firecracker Tubes Braided Along the Strip (立體紅炮竹串)
    const tubesGroup = new THREE.Group();
    tubesGroup.name = 'crackerTubes';
    const tubeGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.24, 8);
    tubeGeo.rotateZ(Math.PI / 2);
    const tubeMat = new THREE.MeshStandardMaterial({ color: 0xff1744, roughness: 0.45 });
    for (let z = -length / 2 + 0.5; z <= length / 2 - 0.4; z += 0.45) {
      [-0.22, 0.22].forEach((sideX, sIdx) => {
        const tube = new THREE.Mesh(tubeGeo, tubeMat);
        tube.position.set(sideX, 0.075, z);
        tube.rotation.y = (sIdx === 0 ? 0.35 : -0.35);
        tubesGroup.add(tube);
      });
    }
    group.add(tubesGroup);

    // Glowing Fuse Spark at Front Tip (點燃引線火花)
    const fuseSpark = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffea00 })
    );
    fuseSpark.name = 'fuseSpark';
    fuseSpark.position.set(0, 0.12, length / 2);
    group.add(fuseSpark);

    // Rolled bundle at end
    const rollGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.8, 12);
    rollGeo.rotateZ(Math.PI / 2);
    const roll = new THREE.Mesh(rollGeo, mat);
    roll.position.set(0, 0.35, -length / 2);
    group.add(roll);

    return group;
  }

  // 15. Road Asphalt Pothole (道路補丁與坑洞)
  createPothole() {
    const pot = new THREE.Group();
    pot.userData = { type: 'pothole' };

    const geo = new THREE.CylinderGeometry(0.9, 1.0, 0.04, 8);
    const mat = new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.95 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0.02, 0);
    pot.add(mesh);

    return pot;
  }

  // 15.5. Taiwanese Cast-Iron Manhole Cover (台灣馬路人孔蓋 - 金屬凹凸滑移與彈跳)
  createManholeCover(utilityType = 'taipower') {
    const group = new THREE.Group();
    group.userData = { type: 'manholeCover', utility: utilityType };

    // Outer recessed asphalt rim ring
    const rimGeo = new THREE.CylinderGeometry(0.62, 0.64, 0.03, 24);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.9, metalness: 0.3 });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(0, 0.015, 0);
    group.add(rim);

    // Cast iron main lid (鑄鐵圓蓋)
    const lidGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.04, 24);
    const lidMat = new THREE.MeshStandardMaterial({
      color: 0x363a3e,
      roughness: 0.42,
      metalness: 0.78
    });
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.position.set(0, 0.025, 0);
    group.add(lid);

    // Center utility emblem badge (台電閃電 / 水字紋 / 雨水下水道)
    const emblemGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.045, 12);
    let emblemColor = 0xd32f2f; // Taipower red mark or metal bronze
    if (utilityType === 'water') emblemColor = 0x1976d2;
    if (utilityType === 'sewer') emblemColor = 0xf57c00;
    const emblemMat = new THREE.MeshStandardMaterial({ color: emblemColor, roughness: 0.5, metalness: 0.5 });
    const emblem = new THREE.Mesh(emblemGeo, emblemMat);
    emblem.position.set(0, 0.028, 0);
    group.add(emblem);

    // Anti-slip diamond raised rib bars (防滑鑄鐵十字凸紋)
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x282b2e, roughness: 0.5, metalness: 0.8 });
    for (let r = 0; r < 4; r++) {
      const angle = (r * Math.PI) / 4;
      const barGeo = new THREE.BoxGeometry(0.78, 0.05, 0.04);
      const bar = new THREE.Mesh(barGeo, ribMat);
      bar.position.set(0, 0.026, 0);
      bar.rotation.y = angle;
      group.add(bar);
    }

    return group;
  }

  // 16. Scrap Cardboard Tricycle (資源回收阿伯紙箱三輪車 - 動態散落紙箱骨牌挑戰)
  createCardboardTricycle() {
    const group = new THREE.Group();
    group.userData = {
      type: 'cardboardTricycle',
      isScattered: false,
      boxes: [],
      ropes: [],
      scatterOffsets: [
        { x: -1.6, y: 0.25, z: -1.8, ry: 0.45 },
        { x: 1.8, y: 0.28, z: -0.9, ry: -0.6 },
        { x: -1.2, y: 0.26, z: 1.2, ry: 0.8 },
        { x: 1.5, y: 0.25, z: 2.1, ry: -0.3 },
        { x: 0.2, y: 0.24, z: -3.2, ry: 1.1 }
      ]
    };

    // Metal Frame & Pedals
    const frameGeo = new THREE.BoxGeometry(0.12, 0.12, 2.2);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.8, metalness: 0.3 });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.set(0, 0.45, 0);
    group.add(frame);

    // Chain Guard & Chrome Pedals (鏈條保護蓋與腳踏板)
    const chainGuard = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.45), this.materials.blackPlastic);
    chainGuard.position.set(0.12, 0.35, 0.2);
    group.add(chainGuard);
    [-0.18, 0.18].forEach(x => {
      const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.08), this.materials.chrome);
      pedal.position.set(x, 0.28, 0.2);
      group.add(pedal);
    });

    // Front Wheel
    const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.1, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const fWheel = new THREE.Mesh(wheelGeo, this.materials.tireRubber);
    fWheel.position.set(0, 0.35, 1.1);
    group.add(fWheel);

    // Rear Axle & Wheels
    [-0.55, 0.55].forEach(x => {
      const rWheel = new THREE.Mesh(wheelGeo, this.materials.tireRubber);
      rWheel.position.set(x, 0.35, -0.6);
      group.add(rWheel);
    });

    // Handlebars
    const barGeo = new THREE.BoxGeometry(0.75, 0.06, 0.06);
    const bar = new THREE.Mesh(barGeo, this.materials.chrome);
    bar.position.set(0, 0.95, 0.9);
    group.add(bar);

    // Elderly Cyclist NPC
    // Body (Blue undershirt)
    const bodyGeo = new THREE.BoxGeometry(0.38, 0.55, 0.28);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1976d2, roughness: 0.7 });
    const cyclistBody = new THREE.Mesh(bodyGeo, bodyMat);
    cyclistBody.position.set(0, 1.05, 0.3);
    cyclistBody.rotation.x = 0.25; // Leaning forward pedaling
    group.add(cyclistBody);

    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), this.materials.skin);
    head.position.set(0, 1.45, 0.42);
    group.add(head);

    // Bamboo Conical Straw Hat (傳統竹編斗笠)
    const hatGeo = new THREE.ConeGeometry(0.38, 0.16, 12);
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xd7ccc8, roughness: 0.85 });
    const hat = new THREE.Mesh(hatGeo, hatMat);
    hat.position.set(0, 1.56, 0.42);
    group.add(hat);

    // White Towel around neck (白汗毛巾)
    const towelGeo = new THREE.BoxGeometry(0.32, 0.08, 0.18);
    const towelMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const towel = new THREE.Mesh(towelGeo, towelMat);
    towel.position.set(0, 1.34, 0.38);
    group.add(towel);

    // Rear Wooden Cargo Bed
    const bedGeo = new THREE.BoxGeometry(1.2, 0.1, 1.4);
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 });
    const bed = new THREE.Mesh(bedGeo, bedMat);
    bed.position.set(0, 0.55, -0.6);
    group.add(bed);

    // Swaying Cardboard Stack (2.5m Tall Towering Stack!)
    const stackPivot = new THREE.Group();
    stackPivot.name = 'cardboardStack';
    stackPivot.position.set(0, 0.6, -0.6);
    group.add(stackPivot);

    const boxLayers = [
      { w: 1.25, h: 0.5, d: 1.3, y: 0.25, c: 0xcaa472 },
      { w: 1.15, h: 0.6, d: 1.25, y: 0.8, c: 0xd7b889 },
      { w: 1.3, h: 0.55, d: 1.2, y: 1.35, c: 0xbfa06d },
      { w: 1.1, h: 0.5, d: 1.15, y: 1.85, c: 0xd2b48c },
      { w: 0.95, h: 0.45, d: 1.05, y: 2.3, c: 0xc49e68 }
    ];

    const initialBoxes = [];
    boxLayers.forEach((l, idx) => {
      const bGeo = new THREE.BoxGeometry(l.w, l.h, l.d);
      const bMat = new THREE.MeshStandardMaterial({ color: l.c, roughness: 0.9 });
      const bMesh = new THREE.Mesh(bGeo, bMat);
      const ix = (idx % 2 === 0 ? 0.04 : -0.04);
      const iz = (idx % 3 === 0 ? 0.05 : -0.05);
      const ry = (idx * 0.08) - 0.15;
      bMesh.position.set(ix, l.y, iz);
      bMesh.rotation.y = ry;
      initialBoxes.push({ mesh: bMesh, origPos: { x: ix, y: l.y, z: iz }, origRy: ry });
      stackPivot.add(bMesh);
      group.userData.boxes.push(bMesh);
    });

    // Yellow Twine Strings (束帶繩子)
    const ropeGeo = new THREE.CylinderGeometry(0.02, 0.02, 2.5);
    const ropeMat = new THREE.MeshBasicMaterial({ color: 0xffeb3b });
    [-0.4, 0.4].forEach(x => {
      const rope = new THREE.Mesh(ropeGeo, ropeMat);
      rope.position.set(x, 1.25, 0);
      stackPivot.add(rope);
      group.userData.ropes.push(rope);
    });

    // Dynamic Scatter & Reset Methods (紙箱骨牌散落機制)
    group.userData.scatterBoxes = function() {
      if (this.isScattered) return;
      this.isScattered = true;
      this.ropes.forEach(r => { r.visible = false; });
      this.boxes.forEach((bMesh, idx) => {
        const off = this.scatterOffsets[idx % this.scatterOffsets.length];
        bMesh.position.set(off.x, off.y - 0.6, off.z + 0.6); // Relative to stackPivot
        bMesh.rotation.y = off.ry;
        bMesh.rotation.z = (idx % 2 === 0 ? 0.2 : -0.2);
      });
    };

    group.userData.resetBoxes = function() {
      this.isScattered = false;
      this.ropes.forEach(r => { r.visible = true; });
      initialBoxes.forEach(item => {
        item.mesh.position.set(item.origPos.x, item.origPos.y, item.origPos.z);
        item.mesh.rotation.y = item.origRy;
        item.mesh.rotation.z = 0;
      });
    };

    return group;
  }

  // 17. Broadcast Sound Truck (土窯雞/炭烤地瓜廣播發財車)
  createSoundTruck() {
    const truck = new THREE.Group();
    truck.userData = { type: 'soundTruck' };

    // Standard blue truck body
    const baseTruck = this.createBlueTruck();
    truck.add(baseTruck);

    // Megaphone Speaker on Cab Roof (大聲公高音喇叭)
    const speakerGroup = new THREE.Group();
    speakerGroup.name = 'megaphoneSpeaker';
    speakerGroup.position.set(0, 2.2, 0.9);

    const hornConeGeo = new THREE.ConeGeometry(0.24, 0.45, 12, 1, true);
    hornConeGeo.rotateX(-Math.PI / 2);
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xeeeeee, metalness: 0.4, roughness: 0.3 });
    const hornCone = new THREE.Mesh(hornConeGeo, hornMat);
    speakerGroup.add(hornCone);

    const hornBaseGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.2, 10);
    hornBaseGeo.rotateX(-Math.PI / 2);
    const hornBase = new THREE.Mesh(hornBaseGeo, hornMat);
    hornBase.position.set(0, 0, 0.28);
    speakerGroup.add(hornBase);

    truck.add(speakerGroup);

    // Roasting Barrels in Truck Bed (炭烤土窯桶)
    [-0.45, 0.45].forEach((x, idx) => {
      const barrelGeo = new THREE.CylinderGeometry(0.42, 0.45, 0.9, 14);
      const barrelMat = new THREE.MeshStandardMaterial({ color: 0x37474f, metalness: 0.6, roughness: 0.4 });
      const barrel = new THREE.Mesh(barrelGeo, barrelMat);
      barrel.position.set(x, 1.3, -1.0 + (idx * 0.4));
      truck.add(barrel);

      // Chimney Pipe with Smoke (排煙煙囪)
      const chimney = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.8, 8),
        new THREE.MeshStandardMaterial({ color: 0x212121, metalness: 0.8 })
      );
      chimney.position.set(x, 1.9, -1.0 + (idx * 0.4));
      truck.add(chimney);
    });

    // Sound Truck Banners on Sides (紅色經典布條: 土窯雞 烤地瓜)
    const bannerTex = this.createTextTexture('傳統炭烤土窯雞', '#d50000', '#ffeb3b', 30, '香熱燒地瓜');
    const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, side: THREE.DoubleSide });

    const bannerL = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), bannerMat);
    bannerL.position.set(-1.05, 1.25, -0.9);
    bannerL.rotation.y = -Math.PI / 2;
    truck.add(bannerL);

    const bannerR = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), bannerMat);
    bannerR.position.set(1.05, 1.25, -0.9);
    bannerR.rotation.y = Math.PI / 2;
    truck.add(bannerR);

    // Pulsing Sound Wave indicator ring
    const ringGeo = new THREE.RingGeometry(0.3, 0.45, 16);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0, side: THREE.DoubleSide });
    const waveRing = new THREE.Mesh(ringGeo, ringMat);
    waveRing.name = 'soundWaveRing';
    waveRing.position.set(0, 2.2, 0.6);
    truck.add(waveRing);

    return truck;
  }

  // 18. Roadwork Steel Jump Plate (道路施工鋼板跳台與閃爍三角錐)
  createRoadworkSteelPlate(width = 3.6, length = 4.2) {
    const group = new THREE.Group();
    group.userData = { type: 'steelPlate' };

    // Heavy Corrugated Steel Plate (厚重鋪路鋼板跳台)
    const plateGeo = new THREE.BoxGeometry(width, 0.14, length);
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x546e7a,
      roughness: 0.52,
      metalness: 0.65,
      envMapIntensity: 0.6
    });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(0, 0.07, 0);
    plate.receiveShadow = true;
    group.add(plate);

    // 3D Beveled Approach Ramps & Anti-Slip Diamond Tread Ribs
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.45, metalness: 0.75 });
    for (let z = -length / 2 + 0.45; z <= length / 2 - 0.45; z += 0.55) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(width - 0.25, 0.025, 0.08), ribMat);
      rib.position.set(0, 0.145, z);
      group.add(rib);
    }

    // Glowing Stunt Jump Chevron Arrows on Ramp Surface
    const chevronMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.4,
      roughness: 0.2
    });
    [-0.9, 0, 0.9].forEach(zOff => {
      [-1, 1].forEach(side => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.02, 0.12), chevronMat);
        wing.position.set(side * 0.26, 0.15, zOff);
        wing.rotation.y = side * 0.48;
        group.add(wing);
      });
    });

    // Yellow & Black Hazard Edge Wedge Ramps (黑黃警示斜坡邊框)
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffeb3b });
    const edgeFront = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, 0.34), stripeMat);
    edgeFront.position.set(0, 0.05, length / 2);
    edgeFront.rotation.x = 0.22;
    group.add(edgeFront);

    const edgeBack = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, 0.34), stripeMat);
    edgeBack.position.set(0, 0.05, -length / 2);
    edgeBack.rotation.x = -0.22;
    group.add(edgeBack);

    // Flanking Construction Cones with Blinking Hazard Strobes
    [-width / 2 - 0.35, width / 2 + 0.35].forEach((x, idx) => {
      // Traffic Cone (三角錐)
      const coneGeo = new THREE.ConeGeometry(0.2, 0.7, 10);
      const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6d00, roughness: 0.5 });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(x, 0.35, idx === 0 ? -length / 3 : length / 3);
      group.add(cone);

      // Reflective white stripe on cone
      const whiteBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.15, 0.18, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      whiteBand.position.set(x, 0.35, idx === 0 ? -length / 3 : length / 3);
      group.add(whiteBand);

      // Blinking Yellow Warning Strobe Light (施工爆閃黃燈)
      const strobe = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffea00 })
      );
      strobe.name = 'hazardLight';
      strobe.position.set(x, 0.8, idx === 0 ? -length / 3 : length / 3);
      group.add(strobe);
    });

    return group;
  }

  // 19. Trackside Photographer NPC (北宜九彎十八拐追焦大砲手)
  createTracksidePhotographer() {
    const group = new THREE.Group();
    group.userData = { type: 'photographer' };

    // Folding Camp Chair (折疊椅)
    const chairGeo = new THREE.BoxGeometry(0.55, 0.45, 0.5);
    const chairMat = new THREE.MeshStandardMaterial({ color: 0x0277bd, roughness: 0.8 });
    const chair = new THREE.Mesh(chairGeo, chairMat);
    chair.position.set(0, 0.25, 0);
    group.add(chair);

    // Photographer Body sitting down
    const bodyGeo = new THREE.BoxGeometry(0.42, 0.6, 0.3);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.7 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.set(0, 0.75, 0.05);
    group.add(body);

    // Head with Baseball Cap turned backwards
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), this.materials.skin);
    head.position.set(0, 1.15, 0.08);
    group.add(head);

    const capGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 10);
    const cap = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: 0xd50000 }));
    cap.position.set(0, 1.24, 0.05);
    group.add(cap);

    // Tripod (三腳架)
    const tripodGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6);
    const tripodMat = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.8 });
    const tripodCenter = new THREE.Mesh(tripodGeo, tripodMat);
    tripodCenter.position.set(0, 0.55, 0.5);
    group.add(tripodCenter);

    // Canon "White Bazooka" Telephoto Lens (大砲神鏡 - 70-200mm / 400mm 白鏡)
    const lensGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.5, 14);
    lensGeo.rotateX(Math.PI / 2);
    const lensMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.25, metalness: 0.3 });
    const bigLens = new THREE.Mesh(lensGeo, lensMat);
    bigLens.position.set(0, 1.1, 0.65);
    group.add(bigLens);

    // Red luxury ring on lens (L 鏡標誌紅圈)
    const redRingGeo = new THREE.CylinderGeometry(0.132, 0.132, 0.03, 14);
    redRingGeo.rotateX(Math.PI / 2);
    const redRing = new THREE.Mesh(redRingGeo, new THREE.MeshBasicMaterial({ color: 0xd50000 }));
    redRing.position.set(0, 1.1, 0.82);
    group.add(redRing);

    // DSLR Camera Body
    const camGeo = new THREE.BoxGeometry(0.24, 0.18, 0.15);
    const cam = new THREE.Mesh(camGeo, this.materials.blackPlastic);
    cam.position.set(0, 1.1, 0.35);
    group.add(cam);

    // Strobe Speedlite Flash (機頂大閃光燈)
    const flashHeadGeo = new THREE.BoxGeometry(0.12, 0.14, 0.1);
    const flashHead = new THREE.Mesh(flashHeadGeo, this.materials.blackPlastic);
    flashHead.position.set(0, 1.26, 0.35);
    group.add(flashHead);

    const flashBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff, visible: false })
    );
    flashBulb.name = 'flashBulb';
    flashBulb.position.set(0, 1.26, 0.42);
    group.add(flashBulb);

    // Cooler box beside chair (冰桶與手搖杯)
    const cooler = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.3, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.5 })
    );
    cooler.position.set(0.45, 0.15, 0.1);
    group.add(cooler);

    return group;
  }

  // 20. Betel Nut Kiosk & Iced Water Nitro Station (雙子星檳榔攤 ＆ 結冰水氮氣補給站)
  createBetelNutKiosk() {
    const group = new THREE.Group();
    group.userData = { type: 'betelNutKiosk' };

    // Glass Booth Structure
    const boothGeo = new THREE.BoxGeometry(2.8, 2.6, 2.2);
    const boothMat = new THREE.MeshStandardMaterial({
      color: 0x80deea,
      roughness: 0.1,
      metalness: 0.8,
      transparent: true,
      opacity: 0.65
    });
    const booth = new THREE.Mesh(boothGeo, boothMat);
    booth.position.set(0, 1.3, 0);
    group.add(booth);

    // Aluminum Frame Edges (亮綠金屬邊框)
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x00e676, roughness: 0.3, metalness: 0.7 });
    [-1.35, 1.35].forEach(x => {
      [-1.05, 1.05].forEach(z => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 0.1), frameMat);
        pillar.position.set(x, 1.3, z);
        group.add(pillar);
      });
    });

    // Glass Counter inside
    const counterGeo = new THREE.BoxGeometry(2.4, 0.9, 0.6);
    const counterMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const counter = new THREE.Mesh(counterGeo, counterMat);
    counter.position.set(0, 0.45, 0.3);
    group.add(counter);

    // Red & Green Betel Nut Packets on Counter (雙子星幼齒菁仔 ＆ 包葉盒)
    const betelBoxGroup = new THREE.Group();
    betelBoxGroup.name = 'betelNutBoxes';
    betelBoxGroup.position.set(-0.45, 0.92, 0.3);
    const redBoxMat = new THREE.MeshStandardMaterial({ color: 0xd50000, roughness: 0.4 });
    const greenBoxMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.4 });
    [-0.12, 0, 0.12].forEach((bx, idx) => {
      const bMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.12), (idx % 2 === 0 ? redBoxMat : greenBoxMat));
      bMesh.position.set(bx, 0.025, 0);
      betelBoxGroup.add(bMesh);
      // Second layer
      const topMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.12), (idx % 2 === 1 ? redBoxMat : greenBoxMat));
      topMesh.position.set(bx, 0.075, 0);
      betelBoxGroup.add(topMesh);
    });
    group.add(betelBoxGroup);

    // Glass Drink Cooler Fridge (直立式冷藏飲料展示櫃 - 保力達B/維他露/純喫茶)
    const fridgeGroup = new THREE.Group();
    fridgeGroup.name = 'drinkFridge';
    fridgeGroup.position.set(0.9, 0.72, 0.25);

    const fridgeCasing = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 1.4, 0.5),
      new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.3 })
    );
    fridgeGroup.add(fridgeCasing);

    // Glowing interior display with shelves
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, metalness: 0.6 });
    [-0.2, 0.1, 0.4].forEach(sy => {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.02, 0.42), shelfMat);
      shelf.position.set(0, sy, 0.02);
      fridgeGroup.add(shelf);

      // Mini cans on shelves (保力達褐色瓶、維他露亮黃、水藍礦泉水)
      const canColors = [0x5d4037, 0xffeb3b, 0x00e5ff];
      [-0.15, 0, 0.15].forEach((cx, cIdx) => {
        const canMat = new THREE.MeshStandardMaterial({ color: canColors[cIdx], roughness: 0.3, metalness: 0.4 });
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8), canMat);
        can.position.set(cx, sy + 0.06, 0.08);
        fridgeGroup.add(can);
      });
    });

    // Glass door
    const glassDoor = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 1.35, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x80deea, transparent: true, opacity: 0.45, roughness: 0.1 })
    );
    glassDoor.position.set(0, 0, 0.26);
    fridgeGroup.add(glassDoor);
    group.add(fridgeGroup);

    // Kiosk Vendor NPC (檳榔西施)
    const vendorBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.6, 0.25),
      new THREE.MeshStandardMaterial({ color: 0xff4081, roughness: 0.6 })
    );
    vendorBody.position.set(0, 1.15, -0.2);
    group.add(vendorBody);

    const vendorHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), this.materials.skin);
    vendorHead.position.set(0, 1.55, -0.2);
    group.add(vendorHead);

    // Rooftop Signboard (雙子星檳榔 結冰水)
    const signTex = this.createTextTexture('雙子星檳榔', '#d50000', '#00e5ff', 32, '幼齒包葉 結冰水');
    const signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.8, 0.2),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xd50000, emissiveIntensity: 0.5 })
    );
    signMesh.position.set(0, 2.9, 0.9);
    group.add(signMesh);

    // Peacock Neon Rings on Roof (旋轉孔雀七彩霓虹燈圈)
    const peacockGroup = new THREE.Group();
    peacockGroup.name = 'peacockNeon';
    peacockGroup.position.set(0, 3.4, 0);

    const neonColors = [0xff1744, 0x00e5ff, 0x76ff03, 0xffd600, 0xd500f9];
    neonColors.forEach((col, idx) => {
      const ringGeo = new THREE.TorusGeometry(0.4 + idx * 0.16, 0.03, 8, 24);
      const ringMat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.8 });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      peacockGroup.add(ring);
    });
    group.add(peacockGroup);

    // Floating 3D Nitro Pickup Bottle ("結冰水")
    const bottleGroup = new THREE.Group();
    bottleGroup.name = 'nitroBottle';
    bottleGroup.position.set(2.4, 1.1, 0.5);

    // Frost blue water bottle
    const bottleGeo = new THREE.CylinderGeometry(0.2, 0.22, 0.8, 12);
    const bottleMat = new THREE.MeshStandardMaterial({
      color: 0x40c4ff,
      roughness: 0.1,
      metalness: 0.5,
      transparent: true,
      opacity: 0.85,
      emissive: 0x00e5ff,
      emissiveIntensity: 0.6
    });
    const bottle = new THREE.Mesh(bottleGeo, bottleMat);
    bottleGroup.add(bottle);

    // Bottle cap
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: 0x0288d1 })
    );
    cap.position.y = 0.45;
    bottleGroup.add(cap);

    // Frost Glow Ring
    const glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.5, 16),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
    );
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = -0.4;
    bottleGroup.add(glowRing);

    group.add(bottleGroup);

    return group;
  }

  // 21. Police DUI Breathalyzer Checkpoint (警察路檢酒測臨檢站)
  createPoliceCheckpoint() {
    const group = new THREE.Group();
    group.userData = { type: 'policeCheckpoint' };

    // Police Cruiser Car (白黑警車)
    const cruiser = new THREE.Group();
    cruiser.position.set(0, 0, 0);

    const bodyGeo = new THREE.BoxGeometry(2.1, 0.8, 4.4);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
    const carBody = new THREE.Mesh(bodyGeo, bodyMat);
    carBody.position.y = 0.65;
    cruiser.add(carBody);

    // Black hood & trunk (黑白相間警車)
    const hood = new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 0.05, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3 })
    );
    hood.position.set(0, 1.06, 1.3);
    cruiser.add(hood);

    // Police Cruiser Cabin with tinted windows
    const cabGeo = new THREE.BoxGeometry(1.8, 0.65, 2.2);
    const cab = new THREE.Mesh(cabGeo, this.materials.glassTinted);
    cab.position.set(0, 1.35, -0.2);
    cruiser.add(cab);

    // Strobe Lightbar on roof (紅藍交替警示爆閃燈)
    const lightbar = new THREE.Group();
    lightbar.position.set(0, 1.75, -0.2);

    const barBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.1, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x212121, metalness: 0.9 })
    );
    lightbar.add(barBase);

    // Left Red Strobe
    const redStrobe = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.12, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xd50000, emissiveIntensity: 2.0 })
    );
    redStrobe.name = 'lightbarRed';
    redStrobe.position.set(-0.35, 0.05, 0);
    lightbar.add(redStrobe);

    // Right Blue Strobe
    const blueStrobe = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.12, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00b0ff, emissiveIntensity: 2.0 })
    );
    blueStrobe.name = 'lightbarBlue';
    blueStrobe.position.set(0.35, 0.05, 0);
    lightbar.add(blueStrobe);

    cruiser.add(lightbar);
    group.add(cruiser);

    // Police Officer NPC (執勤交警)
    const officer = new THREE.Group();
    officer.name = 'policeOfficer';
    officer.position.set(-2.5, 0, 1.0);

    // Body in Reflective Yellow Vest (螢光黃反光背心)
    const offBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.65, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xeeff41, emissive: 0xc6ff00, emissiveIntensity: 0.4 })
    );
    offBody.position.y = 1.05;
    officer.add(offBody);

    // Reflective white stripes
    const vestStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.08, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6 })
    );
    vestStripe.position.y = 1.15;
    officer.add(vestStripe);

    // Head with Police Cap
    const offHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), this.materials.skin);
    offHead.position.y = 1.48;
    officer.add(offHead);

    const offCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.18, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: 0x1a237e })
    );
    offCap.position.y = 1.58;
    officer.add(offCap);

    // Arm with Waving Red LED Traffic Baton (揮舞紅色指揮棒)
    const armPivot = new THREE.Group();
    armPivot.name = 'batonArmPivot';
    armPivot.position.set(0.26, 1.25, 0);

    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.45, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x1a237e })
    );
    arm.position.y = -0.2;
    armPivot.add(arm);

    // Glowing Red LED Baton
    const baton = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.65, 8),
      new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 2.2 })
    );
    baton.name = 'trafficBaton';
    baton.position.set(0, -0.5, 0.2);
    baton.rotation.x = Math.PI / 4;
    armPivot.add(baton);

    officer.add(armPivot);
    group.add(officer);

    // Checkpoint Barricade (酒測臨檢 停車受檢 告示牌)
    const signTex = this.createTextTexture('酒測臨檢', '#d50000', '#ffffff', 32, '停車受檢 違者重罰');
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.9, 0.15),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 })
    );
    board.position.set(-2.5, 0.7, -1.0);
    group.add(board);

    // Barricade legs
    [-1.0, 1.0].forEach(bx => {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8),
        new THREE.MeshStandardMaterial({ color: 0x424242 })
      );
      leg.position.set(-2.5 + bx, 0.45, -1.0);
      group.add(leg);
    });

    return group;
  }

  // 22. Taiwanese Street Tyrant Space Hog (路霸佔位器：破辦公椅 / 水泥油漆桶 / 盆栽陣)
  createStreetHogObstacle(type = 0) {
    const group = new THREE.Group();
    group.name = 'streetHog';

    if (type === 0) {
      // A. Broken Swivel Office Chair (破爛辦公椅 + 紅磚塊)
      const baseMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.35, 0.05, 5),
        new THREE.MeshStandardMaterial({ color: 0x212121 })
      );
      baseMesh.position.y = 0.08;
      group.add(baseMesh);

      // Gas lift pole
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.45, 8),
        this.materials.chrome
      );
      pole.position.y = 0.3;
      group.add(pole);

      // Seat cushion
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.1, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x424242, roughness: 0.9 })
      );
      seat.position.y = 0.55;
      group.add(seat);

      // Backrest
      const back = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.55, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.9 })
      );
      back.position.set(0, 0.85, -0.22);
      back.rotation.x = -0.08;
      group.add(back);

      // Red construction brick on seat ("請勿停車")
      const brick = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.12, 0.14),
        new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.95 })
      );
      brick.position.set(0, 0.65, 0);
      brick.rotation.y = 0.2;
      group.add(brick);

      // Cardboard sign "請勿停車" taped to back
      const signTex = this.createTextTexture('請勿停車', '#ffeb3b', '#d50000', 36, '佔位自用');
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.28, 0.02),
        new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 })
      );
      sign.position.set(0, 0.88, 0.06);
      group.add(sign);
    } else if (type === 1) {
      // B. Cement-Filled Paint Bucket with Warning Rebar (灌水泥油漆桶插鐵棍)
      const bucket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.2, 0.48, 12),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
      );
      bucket.position.y = 0.24;
      group.add(bucket);

      // Cement surface inside bucket
      const cement = new THREE.Mesh(
        new THREE.CylinderGeometry(0.23, 0.23, 0.04, 12),
        new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.95 })
      );
      cement.position.y = 0.46;
      group.add(cement);

      // Rusty Rebar / Bamboo pole sticking up
      const rebar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 1.3, 8),
        new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.8 })
      );
      rebar.position.set(0, 0.9, 0);
      group.add(rebar);

      // Yellow caution ribbon waving at tip
      const ribbon = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.45, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.3 })
      );
      ribbon.position.set(0.12, 1.4, 0);
      ribbon.rotation.z = -0.3;
      group.add(ribbon);
    } else {
      // C. Clustered Potted Plants & Styrofoam Box (連環佔位保麗龍花盆)
      const styroBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.35, 0.45),
        new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.9 })
      );
      styroBox.position.set(-0.25, 0.18, 0);
      group.add(styroBox);

      // Soil & green leaves
      const soil = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.04, 0.4),
        new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 1.0 })
      );
      soil.position.set(-0.25, 0.34, 0);
      group.add(soil);

      const leafGroup = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.24, 1),
        new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.8 })
      );
      leafGroup.position.set(-0.25, 0.48, 0);
      group.add(leafGroup);

      // Ceramic flower pot beside it
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.16, 0.45, 10),
        new THREE.MeshStandardMaterial({ color: 0xd84315, roughness: 0.7 })
      );
      pot.position.set(0.35, 0.22, 0);
      group.add(pot);

      const plant = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x43a047, roughness: 0.8 })
      );
      plant.position.set(0.35, 0.55, 0);
      group.add(plant);
    }

    return group;
  }

  // 23. Taiwanese Yellow Compactor Garbage Truck (清潔隊黃色垃圾車)
  createGarbageTruck() {
    const truck = new THREE.Group();
    truck.name = 'garbageTruck';
    truck.userData = { type: 'garbageTruck' };

    // Yellow Truck Cab & Cabin
    const cabGeo = new THREE.BoxGeometry(2.3, 2.2, 2.4);
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffd600, roughness: 0.4 });
    const cab = new THREE.Mesh(cabGeo, yellowMat);
    cab.position.set(0, 1.4, 2.4);
    cab.castShadow = true;
    truck.add(cab);

    // Cab Windshield
    const glassGeo = new THREE.BoxGeometry(2.0, 1.0, 0.05);
    const windshield = new THREE.Mesh(glassGeo, this.materials.alphardGlass);
    windshield.position.set(0, 1.7, 3.62);
    truck.add(windshield);

    // Front Bumper with green/white diagonal stripes
    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.4, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.5 })
    );
    bumper.position.set(0, 0.55, 3.65);
    truck.add(bumper);

    // Large Compactor Cargo Body (Rear)
    const compactorGeo = new THREE.BoxGeometry(2.4, 2.5, 4.6);
    const compactor = new THREE.Mesh(compactorGeo, yellowMat);
    compactor.position.set(0, 1.7, -1.1);
    compactor.castShadow = true;
    truck.add(compactor);

    // EPA Emblem Banner ("環境保護局 資源回收")
    const epaTex = this.createTextTexture('環境保護局', '#ffd600', '#1b5e20', 36, '資源回收 清潔隊');
    const epaSignL = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.85, 3.4),
      new THREE.MeshStandardMaterial({ map: epaTex, roughness: 0.4 })
    );
    epaSignL.position.set(-1.22, 1.8, -1.0);
    epaSignL.rotation.y = Math.PI / 2;
    truck.add(epaSignL);

    const epaSignR = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.85, 3.4),
      new THREE.MeshStandardMaterial({ map: epaTex, roughness: 0.4 })
    );
    epaSignR.position.set(1.22, 1.8, -1.0);
    epaSignR.rotation.y = -Math.PI / 2;
    truck.add(epaSignR);

    // Rear Hopper Door (後斗壓縮進料口 + 壓縮油壓桿 + 資源回收籃 + 拋投瞄準光圈)
    const hopper = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.4, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.65, metalness: 0.35 })
    );
    hopper.position.set(0, 1.1, -3.5);
    hopper.name = 'garbageHopper';
    truck.add(hopper);

    // Side Hydraulic Compactor Cylinders (雙側油壓壓縮機械臂)
    const pistonMat = new THREE.MeshStandardMaterial({ color: 0xcfd8dc, metalness: 0.85, roughness: 0.2 });
    [-1.24, 1.24].forEach(px => {
      const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 10), pistonMat);
      piston.position.set(px, 1.75, -3.15);
      piston.rotation.x = 0.42;
      truck.add(piston);
    });

    // Hanging Green Recycling Basket at Rear (後掛式資源回收鐵籃)
    const recycleBasket = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.55, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.55 })
    );
    recycleBasket.position.set(0, 0.55, -3.95);
    truck.add(recycleBasket);

    // Glowing Emerald Trash-Toss Target Hoop above Hopper (追垃圾車拋投瞄準光環)
    const targetRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.045, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 1.8 })
    );
    targetRing.rotation.x = Math.PI / 2.4;
    targetRing.position.set(0, 1.85, -3.65);
    targetRing.name = 'trashTargetRing';
    truck.add(targetRing);

    // Piled Blue Trash Bags inside hopper
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x1976d2, roughness: 0.3 });
    [-0.5, 0, 0.5].forEach(bx => {
      const bag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 1), bagMat);
      bag.position.set(bx, 1.1, -3.5);
      truck.add(bag);
    });

    // Roof Amber Emergency Rotating Beacons (黃色旋轉警示燈)
    const beaconL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.18, 10),
      new THREE.MeshStandardMaterial({ color: 0xff9100, emissive: 0xff9100, emissiveIntensity: 2.0 })
    );
    beaconL.position.set(-0.7, 2.6, 2.4);
    beaconL.name = 'garbageBeaconL';
    const beaconR = beaconL.clone();
    beaconR.position.x = 0.7;
    beaconR.name = 'garbageBeaconR';

    const strobeL = beaconL.clone();
    strobeL.name = 'garbageStrobeL';
    const strobeR = beaconR.clone();
    strobeR.name = 'garbageStrobeR';
    truck.add(beaconL, beaconR, strobeL, strobeR);

    // 6 Big Truck Wheels
    [-1.8, 0, 1.8].forEach(wz => {
      [-1.15, 1.15].forEach(wx => {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.44, 0.44, 0.3, 16),
          this.materials.tireRubber
        );
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.44, wz);
        truck.add(wheel);
      });
    });

    return truck;
  }

  // 24. Taiwanese Taoist Temple Parade Sedan Chair & Firecrackers (宮廟迎神金轎 ＆ 滿地鞭炮)
  createTempleSedanChair() {
    const group = new THREE.Group();
    group.name = 'templeParade';

    // Wooden Carrying Poles (八抬大轎長竹槓 / 轎槓)
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 5.2, 8);
    poleGeo.rotateX(Math.PI / 2);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.6 });

    const poleL = new THREE.Mesh(poleGeo, poleMat);
    poleL.position.set(-0.75, 0.72, 0);
    const poleR = new THREE.Mesh(poleGeo, poleMat);
    poleR.position.set(0.75, 0.72, 0);
    group.add(poleL, poleR);

    // Central Ornate Golden Sedan Pavilion (金碧輝煌木雕神轎)
    const baseBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.8, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.4 })
    );
    baseBox.position.set(0, 0.8, 0);
    group.add(baseBox);

    // 4 Golden Corner Pillars
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.6, roughness: 0.2 });
    [-0.5, 0.5].forEach(px => {
      [-0.5, 0.5].forEach(pz => {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), pillarMat);
        pillar.position.set(px, 1.6, pz);
        group.add(pillar);
      });
    });

    // Curved Traditional Temple Pavilion Roof (飛簷走壁廟宇屋頂)
    const roofGeo = new THREE.ConeGeometry(1.25, 0.75, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xff8f00, metalness: 0.4, roughness: 0.3 });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(0, 2.3, 0);
    group.add(roof);

    // Roof Top Golden Gourd Ornament (轎頂金葫蘆)
    const gourd = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), pillarMat);
    gourd.position.set(0, 2.8, 0);
    group.add(gourd);

    // RGB Flashing LED Fairy String Lights on Roof Edge (神轎七彩霓虹燈帶)
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.5
    });
    const ledGeo = new THREE.TorusGeometry(0.75, 0.04, 6, 16);
    ledGeo.rotateX(Math.PI / 2);
    const ledRing = new THREE.Mesh(ledGeo, ledMat);
    ledRing.name = 'sedanLeds';
    ledRing.position.set(0, 2.0, 0);
    group.add(ledRing);

    // Red Silk Tassels at 4 Corners (紅色轎角垂簾流蘇)
    [-0.55, 0.55].forEach(tx => {
      [-0.55, 0.55].forEach(tz => {
        const tassel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.06, 0.45, 6),
          new THREE.MeshStandardMaterial({ color: 0xd50000, roughness: 0.6 })
        );
        tassel.position.set(tx, 1.85, tz);
        group.add(tassel);
      });
    });

    // Floor Firecrackers Coils (一長串大紅連珠鞭炮鋪在地上)
    const crackerGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.16, 6);
    crackerGeo.rotateX(Math.PI / 2);
    const crackerMat = new THREE.MeshStandardMaterial({ color: 0xff1744, roughness: 0.5 });

    for (let c = -2.5; c <= 2.5; c += 0.35) {
      const cracker = new THREE.Mesh(crackerGeo, crackerMat);
      cracker.position.set(Math.sin(c * 2) * 0.4, 0.04, c);
      cracker.rotation.y = (Math.random() - 0.5) * 0.8;
      group.add(cracker);
    }

    return group;
  }

  // 25. Rival Multi-App Delivery Monkey NPC (外送員雙開搶單猴子)
  createRivalDeliveryMonkey() {
    const scooter = new THREE.Group();
    scooter.name = 'rivalMonkey';

    // Fluorescent Purple / Magenta Custom Body
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x9c27b0,
      roughness: 0.22,
      metalness: 0.35
    });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 1.15), this.materials.blackPlastic);
    deck.position.set(0, 0.35, 0);
    scooter.add(deck);

    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.62, 0.42), bodyMat);
    cowl.name = 'scooterCowl';
    cowl.position.set(0, 0.72, 0.5);
    cowl.rotation.x = -0.22;
    scooter.add(cowl);

    // Front Headlight with angry cyan-purple eye tint
    const light = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.14, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.5 })
    );
    light.position.set(0, 0.75, 0.72);
    light.rotation.x = -0.22;
    scooter.add(light);

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const fw = new THREE.Mesh(wheelGeo, this.materials.tireRubber);
    fw.name = 'frontWheel';
    fw.position.set(0, 0.22, 0.68);
    const rw = new THREE.Mesh(wheelGeo, this.materials.tireRubber);
    rw.name = 'rearWheel';
    rw.position.set(0, 0.22, -0.58);
    scooter.add(fw, rw);

    // Seat
    const seatBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.8), bodyMat);
    seatBody.name = 'scooterSeatBody';
    seatBody.position.set(0, 0.58, -0.25);
    const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.75), this.materials.blackPlastic);
    seatCushion.name = 'scooterSeatCushion';
    seatCushion.position.set(0, 0.76, -0.25);
    scooter.add(seatBody, seatCushion);

    // Direct Flow Loud Titanium Exhaust Pipe (改裝直通彩鈦管)
    const exh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.065, 0.7, 8),
      new THREE.MeshStandardMaterial({ color: 0x7c4dff, metalness: 0.85, roughness: 0.18 })
    );
    exh.name = 'scooterExhaust';
    exh.rotation.x = Math.PI / 2;
    exh.position.set(0.26, 0.24, -0.42);
    exh.rotation.y = -0.2;
    scooter.add(exh);

    // Neon Magenta Underglow Tube (底盤紫紅霓虹燈管)
    const underglow = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.03, 0.95),
      new THREE.MeshStandardMaterial({ color: 0xf50057, emissive: 0xf50057, emissiveIntensity: 2.0 })
    );
    underglow.name = 'rivalUnderglow';
    underglow.position.set(0, 0.26, 0);
    scooter.add(underglow);

    // Handlebar with Array of 3 Glowing Smartphone Mounts (3 支手機架同時搶單)
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.72, 8),
      this.materials.blackPlastic
    );
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.95, 0.42);
    scooter.add(bar);

    const phoneMat = new THREE.MeshStandardMaterial({
      color: 0x00e676,
      emissive: 0x00e676,
      emissiveIntensity: 2.2
    });

    [-0.22, 0, 0.22].forEach((px, idx) => {
      const phoneMount = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.16, 0.02),
        phoneMat
      );
      phoneMount.name = `monkeyPhone${idx + 1}`;
      phoneMount.position.set(px, 1.05, 0.44);
      phoneMount.rotation.x = 0.4;
      scooter.add(phoneMount);
    });

    // Detailed 3D Rider in Hypebeast Devil-Horn Full-Face Helmet
    const rider = createDetailedRider(this);
    rider.name = 'rider';
    rider.position.set(0, 0.78, -0.05);
    scooter.add(rider);
    applyMountedRiderOutfit(scooter, 'hypebeast');

    // Dual-App Oversized Rear Delivery Box (「雙開外送神人」大保溫箱)
    const boxTex = this.createTextTexture('雙開搶單', '#ff3d00', '#ffffff', 32, '★ 秒殺接單 ★');
    const rearBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.48, 0.52),
      new THREE.MeshStandardMaterial({ map: boxTex, roughness: 0.4 })
    );
    rearBox.position.set(0, 1.0, -0.58);
    scooter.add(rearBox);

    // Floating Overhead VS Rival Beacon (頭頂競速對手光標)
    const rivalBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 1.8 })
    );
    rivalBeacon.name = 'rivalCrownBeacon';
    rivalBeacon.position.set(0, 2.15, -0.05);
    scooter.add(rivalBeacon);

    detailScooter(scooter, this);
    polishScooter(scooter, this);
    return scooter;
  }

  // 26. Night Market Mobile Pushcart Stalls (夜市特色攤販：香腸/地瓜球/鹽酥雞)
  createNightMarketStall(type = 0) {
    const stall = new THREE.Group();
    stall.name = 'marketStall';

    // Stainless Steel Pushcart Counter (白鐵行動攤車身)
    const cartBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.85, 1.0),
      new THREE.MeshStandardMaterial({ color: 0xb0bec5, metalness: 0.6, roughness: 0.3 })
    );
    cartBody.position.y = 0.55;
    stall.add(cartBody);

    // 4 Small Cart Wheels
    [-0.7, 0.7].forEach(wx => {
      [-0.45, 0.45].forEach(wz => {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.12, 0.06, 10),
          this.materials.tireRubber
        );
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.12, wz);
        stall.add(wheel);
      });
    });

    if (type === 0) {
      // A. Grilled Taiwanese Sausage with Dice Gambling Bowl (炭烤香腸攤 ＆ 十八仔骰子)
      const bannerTex = this.createTextTexture('炭烤香腸', '#d50000', '#ffeb3b', 36, '純手工 高粱酒');
      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.45, 0.04),
        new THREE.MeshStandardMaterial({ map: bannerTex })
      );
      signBoard.position.set(0, 1.25, 0.5);
      stall.add(signBoard);

      // Charcoal Grill Basin
      const grill = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.15, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.8 })
      );
      grill.position.set(-0.25, 1.05, 0);
      stall.add(grill);

      // Glowing charcoal embers
      const coal = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.04, 0.4),
        new THREE.MeshStandardMaterial({ color: 0xff3d00, emissive: 0xff1744, emissiveIntensity: 2.0 })
      );
      coal.position.set(-0.25, 1.12, 0);
      stall.add(coal);

      // 6 Sizzling 3D Taiwanese Sausages on Grill Rack (烤網上的高粱酒香腸)
      const sausageMat = new THREE.MeshStandardMaterial({ color: 0xa93226, roughness: 0.32, metalness: 0.1 });
      for (let s = 0; s < 6; s++) {
        const sausage = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.026, 0.14, 6, 8),
          sausageMat
        );
        sausage.rotation.x = Math.PI / 2;
        sausage.rotation.z = (s % 2 === 0 ? 0.06 : -0.06);
        sausage.position.set(-0.55 + s * 0.12, 1.16, 0);
        stall.add(sausage);
      }

      // Big Porcelain Dice Bowl + 4 3D Si-Ba-La Dice (十八仔大碗公與四顆立體骰子)
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.1, 0.12, 14),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
      );
      bowl.position.set(0.5, 1.05, 0);
      stall.add(bowl);

      const diceGroup = new THREE.Group();
      diceGroup.name = 'sibalaDiceGroup';
      const dieMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.25 });
      const pipMat = new THREE.MeshStandardMaterial({ color: 0xd50000, emissive: 0xb71c1c, emissiveIntensity: 0.5 });
      [
        [-0.04, 1.08, -0.03],
        [0.04, 1.08, -0.02],
        [-0.02, 1.08, 0.04],
        [0.04, 1.08, 0.04]
      ].forEach(([dx, dy, dz]) => {
        const die = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.036), dieMat);
        die.position.set(0.5 + dx, dy, dz);
        const pip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.004, 8), pipMat);
        pip.position.set(0.5 + dx, dy + 0.019, dz);
        diceGroup.add(die, pip);
      });
      stall.add(diceGroup);

      // Traditional Big Red Night Market Umbrella (傳統大紅雨傘 + 暖黃鎢絲燈泡)
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.0, 8), this.materials.chrome);
      pole.position.set(0.65, 1.5, -0.35);
      stall.add(pole);

      const umbrella = new THREE.Mesh(
        new THREE.ConeGeometry(1.1, 0.5, 8),
        new THREE.MeshStandardMaterial({ color: 0xd50000, roughness: 0.5 })
      );
      umbrella.position.set(0.65, 2.5, -0.35);
      stall.add(umbrella);

      const marketBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xfff59d, emissive: 0xffca28, emissiveIntensity: 2.2 })
      );
      marketBulb.position.set(0.15, 2.15, 0.1);
      stall.add(marketBulb);
    } else if (type === 1) {
      // B. Golden Sweet Potato Balls Stall (正宗酥脆黑糖地瓜球攤)
      const bannerTex = this.createTextTexture('現炸地瓜球', '#ff8f00', '#ffffff', 34, '大包50 小包30');
      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.45, 0.04),
        new THREE.MeshStandardMaterial({ map: bannerTex })
      );
      signBoard.position.set(0, 1.25, 0.5);
      stall.add(signBoard);

      // Giant Round Iron Frying Wok (大鐵鍋)
      const wok = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.25, 0.22, 16),
        new THREE.MeshStandardMaterial({ color: 0x212121, metalness: 0.7, roughness: 0.4 })
      );
      wok.position.set(0, 1.08, 0);
      stall.add(wok);

      // Stainless Steel Pressing Ladle (壓地瓜球專用大漏勺)
      const ladleHead = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.02, 12),
        this.materials.chrome
      );
      ladleHead.position.set(0.18, 1.22, 0.05);
      ladleHead.rotation.z = -0.35;
      stall.add(ladleHead);

      // Piled Golden & Purple Sweet Potato Balls (金黃與紫色地瓜球)
      const ballMatGold = new THREE.MeshStandardMaterial({ color: 0xffb300, roughness: 0.3 });
      const ballMatPurple = new THREE.MeshStandardMaterial({ color: 0x8e24aa, roughness: 0.3 });
      for (let b = 0; b < 12; b++) {
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(0.065, 8, 8),
          b % 2 === 0 ? ballMatGold : ballMatPurple
        );
        ball.position.set(
          (Math.random() - 0.5) * 0.45,
          1.18 + Math.random() * 0.1,
          (Math.random() - 0.5) * 0.35
        );
        stall.add(ball);
      }
    } else if (type === 2) {
      // C. Crispy Stinky Tofu & Deep-Fried Chicken Stall (正宗深坑酥炸臭豆腐 ＆ 鹽酥雞攤)
      const bannerTex = this.createTextTexture('深坑臭豆腐', '#c2185b', '#ffffff', 32, '現炸鹽酥雞 九層塔');
      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.45, 0.04),
        new THREE.MeshStandardMaterial({ map: bannerTex })
      );
      signBoard.position.set(0, 1.25, 0.5);
      stall.add(signBoard);

      // Deep Fryer Oil Vat with Golden Oil
      const fryerGeo = new THREE.BoxGeometry(0.85, 0.22, 0.52);
      const fryer = new THREE.Mesh(fryerGeo, new THREE.MeshStandardMaterial({ color: 0x455a64, metalness: 0.7 }));
      fryer.position.set(-0.25, 1.05, 0);
      const oilMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.78, 0.04, 0.44),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.8, roughness: 0.2 })
      );
      oilMesh.position.set(-0.25, 1.14, 0);
      stall.add(fryer, oilMesh);

      // 8 Cubical Golden Fried Stinky Tofu Blocks (金黃酥炸臭豆腐塊)
      const tofuMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 });
      for (let tf = 0; tf < 8; tf++) {
        const tofu = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.08), tofuMat);
        tofu.position.set(-0.52 + (tf % 4) * 0.18, 1.18, (tf < 4 ? -0.09 : 0.09));
        stall.add(tofu);
      }

      // Pickled Taiwanese Kimchi Bowl (台式清脆泡菜大盆)
      const kimchiBowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.12, 0.14, 14),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3 })
      );
      kimchiBowl.position.set(0.48, 1.05, 0);
      const cabbageMat = new THREE.MeshStandardMaterial({ color: 0xa3e635, roughness: 0.6 });
      const kimchi = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), cabbageMat);
      kimchi.scale.set(1.1, 0.5, 1.1);
      kimchi.position.set(0.48, 1.14, 0);
      stall.add(kimchiBowl, kimchi);
    } else {
      // D. Traditional Tainan Danzai Noodle / Qiezai Noodle Wooden Cart (老牌切仔麵/台南度小月擔仔麵攤車)
      const bannerTex = this.createTextTexture('老牌擔仔麵', '#d50000', '#ffeb3b', 34, '度小月高湯 切仔麵');
      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.45, 0.04),
        new THREE.MeshStandardMaterial({ map: bannerTex })
      );
      signBoard.position.set(0, 1.25, 0.5);
      stall.add(signBoard);

      // Hanging Red Lantern (紅布提燈)
      const lanternGroup = new THREE.Group();
      lanternGroup.name = 'danzaiLantern';
      const lanternBody = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xd50000, emissive: 0xb71c1c, emissiveIntensity: 1.2 })
      );
      lanternBody.scale.set(1.0, 1.3, 1.0);
      const lanternLight = new THREE.PointLight(0xff7043, 1.5, 4.0);
      lanternGroup.add(lanternBody, lanternLight);
      lanternGroup.position.set(-0.65, 1.85, 0.25);
      stall.add(lanternGroup);

      // 4-Compartment Broth Boiler (四格高湯煮麵槽)
      const boilerGeo = new THREE.BoxGeometry(0.72, 0.25, 0.48);
      const boilerMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, metalness: 0.8, roughness: 0.2 });
      const boiler = new THREE.Mesh(boilerGeo, boilerMat);
      boiler.position.set(-0.25, 1.05, 0);

      // Simmering Broth
      const soupMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.66, 0.04, 0.42),
        new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xb45309, emissiveIntensity: 0.7, roughness: 0.1 })
      );
      soupMesh.position.set(-0.25, 1.15, 0);
      stall.add(boiler, soupMesh);

      // 2 Bamboo Noodle Strainers (竹柄燙麵撈網)
      [-0.38, -0.15].forEach(sx => {
        const strainer = new THREE.Mesh(
          new THREE.CylinderGeometry(0.065, 0.05, 0.12, 10),
          new THREE.MeshStandardMaterial({ color: 0xd4ac0d, metalness: 0.6, roughness: 0.4 })
        );
        strainer.position.set(sx, 1.18, 0.05);
        const handle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.015, 0.015, 0.26, 6),
          new THREE.MeshStandardMaterial({ color: 0x8d6e63 })
        );
        handle.rotation.z = -0.4;
        handle.position.set(sx + 0.08, 1.28, 0.05);
        stall.add(strainer, handle);
      });

      // Stewed Minced Pork Crock (古早味肉燥陶鍋)
      const crock = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.14, 0.16, 12),
        new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.8 })
      );
      crock.position.set(0.42, 1.05, 0);
      const stew = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.02, 12),
        new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.3 })
      );
      stew.position.set(0.42, 1.13, 0);
      stall.add(crock, stew);
    }

    // Rising Food Aroma & Steam Puffs (夜市美食蒸氣熱氣飄香系統)
    const steamGroup = new THREE.Group();
    steamGroup.name = 'stallSteamGroup';
    steamGroup.position.set(0, 1.25, 0);

    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.35,
      depthWrite: false
    });

    const steamPuffs = [];
    for (let p = 0; p < 5; p++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.12 + (p * 0.02), 8, 8),
        steamMat.clone()
      );
      puff.position.set((Math.random() - 0.5) * 0.35, p * 0.22, (Math.random() - 0.5) * 0.3);
      puff.userData = {
        baseY: 0,
        speed: 0.35 + Math.random() * 0.25
      };
      steamGroup.add(puff);
      steamPuffs.push(puff);
    }
    stall.add(steamGroup);
    stall.userData.steamPuffs = steamPuffs;

    return stall;
  }

  // 26.5. Police Portable Tire Spike Strip (警方破胎釘刺帶)
  createSpikeStrip() {
    const group = new THREE.Group();
    group.name = 'spikeStrip';
    group.userData = { type: 'spikeStrip', triggered: false };

    // Rubber base mat along asphalt
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
    const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.03, 0.32), baseMat);
    baseMesh.position.y = 0.015;
    group.add(baseMesh);

    // Yellow & Black Police Caution Banner Ribbon
    const bannerTex = this.createTextTexture('POLICE 停', '#ffeb3b', '#000000', 30, '★ 臨檢攔截 ★');
    const ribbonMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.5 });
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.01, 0.12), ribbonMat);
    ribbon.position.set(0, 0.035, -0.22);
    group.add(ribbon);

    // 20 Sharp Hollow Steel Caltrop Spikes (鋒利空心刺破鋼釘)
    const spikeGeo = new THREE.ConeGeometry(0.022, 0.12, 6);
    const spikeMat = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, metalness: 0.85, roughness: 0.2 });
    for (let i = 0; i < 20; i++) {
      const spike = new THREE.Mesh(spikeGeo, spikeMat);
      const sx = -2.1 + i * 0.22;
      const sz = (i % 2 === 0 ? 0.05 : -0.05);
      spike.position.set(sx, 0.08, sz);
      group.add(spike);
    }

    // Police Strobe LED Pod on curb end
    const podMat = new THREE.MeshStandardMaterial({ color: 0x0d47a1, roughness: 0.3 });
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.24), podMat);
    pod.position.set(2.35, 0.06, 0);
    const blueLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    blueLed.name = 'spikeLed';
    blueLed.position.set(2.35, 0.14, 0);
    group.add(pod, blueLed);

    return group;
  }

  // 27. Pink Supercar Mazu Procession Palanquin (大甲/白沙屯媽祖「粉紅超跑」神轎隊伍)
  createPinkSupercarMazu() {
    const mazuGroup = new THREE.Group();
    mazuGroup.name = 'pinkSupercarMazu';

    // 1. Golden Carrying Poles (兩根長長金黃抬轎木桿)
    const poleGeo = new THREE.CylinderGeometry(0.045, 0.045, 4.4, 12);
    poleGeo.rotateX(Math.PI / 2);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xffca28, roughness: 0.3, metalness: 0.4 });
    [-0.65, 0.65].forEach(px => {
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(px, 0.95, 0);
      mazuGroup.add(pole);
    });

    // 2. Palanquin Wooden Base Frame
    const baseGeo = new THREE.BoxGeometry(1.0, 0.2, 1.2);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.7 });
    const pBase = new THREE.Mesh(baseGeo, baseMat);
    pBase.position.set(0, 0.9, 0);
    mazuGroup.add(pBase);

    // 3. Four Golden Dragon Pillars (四根金龍轎柱)
    const pillarGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.95, 10);
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.6, roughness: 0.2 });
    [
      [-0.42, -0.5], [0.42, -0.5],
      [-0.42, 0.5], [0.42, 0.5]
    ].forEach(([cx, cz]) => {
      const pillar = new THREE.Mesh(pillarGeo, goldMat);
      pillar.position.set(cx, 1.45, cz);
      mazuGroup.add(pillar);
    });

    // 4. Iconic Fluorescent Pink Supercar Roof Canopy (粉紅超跑專屬招牌桃粉紅遮雨簾屋頂)
    const pinkMat = new THREE.MeshStandardMaterial({
      color: 0xff4081,
      roughness: 0.35,
      emissive: 0xf50057,
      emissiveIntensity: 0.35
    });
    const roofGeo = new THREE.ConeGeometry(0.85, 0.55, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, pinkMat);
    roof.position.set(0, 2.15, 0);
    mazuGroup.add(roof);

    // Golden Lotus Crown Finial on top (轎頂金色葫蘆/蓮花寶頂)
    const crownGeo = new THREE.SphereGeometry(0.12, 10, 10);
    const crown = new THREE.Mesh(crownGeo, goldMat);
    crown.position.set(0, 2.5, 0);
    mazuGroup.add(crown);

    // Pink Curtains (粉紅簾布)
    const curtainGeo = new THREE.BoxGeometry(0.92, 0.65, 0.03);
    const curtainF = new THREE.Mesh(curtainGeo, pinkMat);
    curtainF.position.set(0, 1.45, 0.52);
    mazuGroup.add(curtainF);

    const curtainB = new THREE.Mesh(curtainGeo, pinkMat);
    curtainB.position.set(0, 1.45, -0.52);
    mazuGroup.add(curtainB);

    // Temple Banner Sign (拱天宮 / 鎮瀾宮粉紅超跑布條)
    const bannerTex = this.createTextTexture('粉紅超跑', '#ff4081', '#ffffff', 32, '★ 媽祖保庇 ★');
    const bannerSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.3, 0.04),
      new THREE.MeshStandardMaterial({ map: bannerTex })
    );
    bannerSign.position.set(0, 1.85, 0.53);
    mazuGroup.add(bannerSign);

    // 5. Four Palanquin Bearers / Runners (四名穿著橘帽黃衣的轎班抬轎勇士)
    const orangeCapMat = new THREE.MeshStandardMaterial({ color: 0xff6d00, roughness: 0.6 });
    const yellowVestMat = new THREE.MeshStandardMaterial({ color: 0xffd600, roughness: 0.5 });
    const bluePantsMat = new THREE.MeshStandardMaterial({ color: 0x1565c0, roughness: 0.7 });

    const bearerPositions = [
      [-0.65, 1.5], [0.65, 1.5],   // Front runners
      [-0.65, -1.5], [0.65, -1.5]  // Rear runners
    ];

    bearerPositions.forEach(([bx, bz]) => {
      const bearer = new THREE.Group();
      bearer.name = 'mazuBearer';

      // Head with orange pilgrim cap
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), this.materials.skin);
      head.position.y = 1.35;
      bearer.add(head);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 8), orangeCapMat);
      cap.position.y = 1.46;
      bearer.add(cap);

      // Torso in yellow devotional vest
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.45, 0.22), yellowVestMat);
      torso.position.y = 1.05;
      bearer.add(torso);

      // Legs in blue pants
      const legs = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.6, 0.2), bluePantsMat);
      legs.position.y = 0.45;
      bearer.add(legs);

      bearer.position.set(bx, 0, bz);
      mazuGroup.add(bearer);
    });

    // 6. Holy Golden Aura Ring (金光閃閃神明光環)
    const haloGeo = new THREE.TorusGeometry(0.7, 0.035, 8, 24);
    haloGeo.rotateX(Math.PI / 2);
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xffea00 });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(0, 2.55, 0);
    halo.name = 'mazuHalo';
    mazuGroup.add(halo);

    return mazuGroup;
  }

  // 28. Authentic Taiwanese Pedestrian on Crosswalk (行人地獄斑馬線行人)
  createPedestrian(type = 0) {
    const ped = new THREE.Group();
    ped.name = 'pedestrian';

    // 1. Legs (Animated walking pivots)
    const legGeo = new THREE.BoxGeometry(0.14, 0.65, 0.16);
    const legMat = type === 0
      ? new THREE.MeshStandardMaterial({ color: 0xf5cda8, roughness: 0.6 }) // Skirt legs
      : (type === 1
        ? new THREE.MeshStandardMaterial({ color: 0x455a64, roughness: 0.8 }) // Slacks
        : new THREE.MeshStandardMaterial({ color: 0xf5cda8, roughness: 0.6 })); // Shorts

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.12, 0.65, 0);
    const leftLegMesh = new THREE.Mesh(legGeo, legMat);
    leftLegMesh.position.y = -0.32;
    leftLeg.add(leftLegMesh);
    ped.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.12, 0.65, 0);
    const rightLegMesh = new THREE.Mesh(legGeo, legMat);
    rightLegMesh.position.y = -0.32;
    rightLeg.add(rightLegMesh);
    ped.add(rightLeg);

    // 2. Torso & Upper Body
    let torsoMat;
    if (type === 0) {
      torsoMat = new THREE.MeshStandardMaterial({ color: 0xe91e63, roughness: 0.5 }); // Pink floral dress
    } else if (type === 1) {
      torsoMat = new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.7 }); // Elderly cardigan
    } else {
      torsoMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }); // White tank top
    }

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.55, 0.24), torsoMat);
    torso.position.y = 1.05;
    ped.add(torso);

    // 3. Head & Hair/Hats
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), this.materials.skin);
    head.position.y = 1.45;
    ped.add(head);

    // Arms
    const armGeo = new THREE.BoxGeometry(0.1, 0.5, 0.12);
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.25, 1.25, 0);
    const leftArmMesh = new THREE.Mesh(armGeo, this.materials.skin);
    leftArmMesh.position.y = -0.22;
    leftArm.add(leftArmMesh);
    ped.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.25, 1.25, 0);
    const rightArmMesh = new THREE.Mesh(armGeo, this.materials.skin);
    rightArmMesh.position.y = -0.22;
    rightArm.add(rightArmMesh);
    ped.add(rightArm);

    // Type-specific Props & Aesthetics
    if (type === 0) {
      // Umbrella Auntie (撐抗UV花陽傘阿姨)
      const umbrellaPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.85, 6),
        this.materials.chrome
      );
      umbrellaPole.position.set(0.28, 1.45, 0.1);
      ped.add(umbrellaPole);

      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(0.65, 0.28, 12),
        new THREE.MeshStandardMaterial({ color: 0xab47bc, roughness: 0.35 })
      );
      canopy.position.set(0.28, 1.9, 0.1);
      ped.add(canopy);

      // Tote shopping bag on left arm
      const bag = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.28, 0.22),
        new THREE.MeshStandardMaterial({ color: 0xffca28, roughness: 0.4 })
      );
      bag.position.set(-0.28, 0.92, 0);
      ped.add(bag);
    } else if (type === 1) {
      // Elder with Walker / Shopping Pushcart (推菜籃助行車阿公)
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.17, 0.06, 8),
        new THREE.MeshStandardMaterial({ color: 0x4e342e })
      );
      cap.position.y = 1.58;
      ped.add(cap);

      // Pushcart Frame
      const cart = new THREE.Group();
      cart.position.set(0, 0, 0.55);

      const frameMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, metalness: 0.7, roughness: 0.3 });
      // Handles
      const hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6), frameMat);
      hBar.rotation.z = Math.PI / 2;
      hBar.position.y = 0.95;
      cart.add(hBar);

      // Vertical legs
      [-0.18, 0.18].forEach(cx => {
        const cLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 6), frameMat);
        cLeg.position.set(cx, 0.5, 0);
        cart.add(cLeg);
      });

      // Basket
      const basket = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.35, 0.38),
        new THREE.MeshStandardMaterial({ color: 0x2e7d32, wireframe: false, roughness: 0.6 })
      );
      basket.position.set(0, 0.45, 0.1);
      cart.add(basket);

      // White Daikon Radish in basket
      const radish = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.06, 0.35, 8),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
      );
      radish.rotation.z = 0.4;
      radish.position.set(0.06, 0.6, 0.1);
      cart.add(radish);

      ped.add(cart);
    } else {
      // Uncle walking Shiba Inu Dog (吊嘎海灘褲牽柴犬阿伯)
      // Dog
      const dog = new THREE.Group();
      dog.position.set(0.7, 0, 0.3);

      const dogMat = new THREE.MeshStandardMaterial({ color: 0xd97724, roughness: 0.8 }); // Shiba golden tan
      const dogBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.48), dogMat);
      dogBody.position.y = 0.28;
      dog.add(dogBody);

      // Dog Head
      const dogHead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.2), dogMat);
      dogHead.position.set(0, 0.42, 0.26);
      dog.add(dogHead);

      // Dog Ears
      [-0.06, 0.06].forEach(ex => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 4), dogMat);
        ear.position.set(ex, 0.53, 0.26);
        dog.add(ear);
      });

      // Dog Curled Tail
      const tail = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.025, 4, 8), dogMat);
      tail.position.set(0, 0.42, -0.25);
      tail.rotation.x = Math.PI / 2;
      dog.add(tail);

      // Dog Legs
      const dLegGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.22, 6);
      [[-0.08, 0.15], [0.08, 0.15], [-0.08, -0.15], [0.08, -0.15]].forEach(([lx, lz]) => {
        const dLeg = new THREE.Mesh(dLegGeo, dogMat);
        dLeg.position.set(lx, 0.11, lz);
        dog.add(dLeg);
      });

      ped.add(dog);

      // Leash (Tension line from hand to collar)
      const leash = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.85, 4),
        new THREE.MeshBasicMaterial({ color: 0xd50000 })
      );
      leash.position.set(0.48, 0.65, 0.18);
      leash.rotation.z = -0.7;
      ped.add(leash);
    }

    ped.userData = {
      type,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      walkPhase: Math.random() * Math.PI * 2
    };

    return ped;
  }

  // 29. High-Speed Police Pursuit Patrol Cruiser (高速巡邏追捕警車 - 流線曲面升級版)
  createPolicePatrolCar() {
    const cruiser = new THREE.Group();
    cruiser.name = 'policePatrolCruiser';

    // Sculpted Aerodynamic Sedan Main Chassis (White Gloss Clearcoat)
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.2,
      clearcoat: 0.9,
      clearcoatRoughness: 0.15
    });
    const chassisGeo = bodyShell([
      [-2.18, 0.88, 0.38, 0.88],
      [-1.92, 0.98, 0.32, 0.98],
      [-0.95, 1.02, 0.32, 1.02],
      [0.85, 1.02, 0.32, 1.01],
      [1.9, 0.96, 0.35, 0.92],
      [2.2, 0.84, 0.42, 0.78]
    ]);
    const carBody = new THREE.Mesh(chassisGeo, bodyMat);
    carBody.castShadow = true;
    carBody.receiveShadow = true;
    cruiser.add(carBody);

    // Sculpted Tinted Greenhouse Cabin
    const cabinGeo = bodyShell([
      [-1.45, 0.78, 0.95, 1.06],
      [-0.92, 0.80, 0.96, 1.52],
      [0.32, 0.78, 0.96, 1.52],
      [1.05, 0.82, 0.95, 1.02]
    ]);
    const cabin = new THREE.Mesh(cabinGeo, this.materials.glassTinted);
    cruiser.add(cabin);

    // Black Painted Hood, Roof Cap & Trunk (台灣黑白相間警車塗裝)
    const blackPaintMat = new THREE.MeshPhysicalMaterial({
      color: 0x14181d,
      roughness: 0.25,
      metalness: 0.35,
      clearcoat: 0.85
    });
    const hood = new THREE.Mesh(new RoundedBoxGeometry(1.78, 0.08, 1.15, 2, 0.03), blackPaintMat);
    hood.position.set(0, 0.96, 1.48);
    hood.rotation.x = 0.06;
    cruiser.add(hood);

    const trunk = new THREE.Mesh(new RoundedBoxGeometry(1.72, 0.08, 0.82, 2, 0.03), blackPaintMat);
    trunk.position.set(0, 0.98, -1.65);
    cruiser.add(trunk);

    // Front Bumper with Heavy-Duty Steel Push Bar (防撞牛欄桿)
    const bumper = new THREE.Mesh(
      new RoundedBoxGeometry(1.92, 0.32, 0.24, 2, 0.06),
      blackPaintMat
    );
    bumper.position.set(0, 0.48, 2.18);
    cruiser.add(bumper);

    const pushBar = new THREE.Mesh(
      new RoundedBoxGeometry(0.95, 0.38, 0.09, 2, 0.03),
      this.materials.chrome
    );
    pushBar.position.set(0, 0.64, 2.32);
    cruiser.add(pushBar);

    // Sharp LED Headlights & Rear Taillight Bar
    [-0.68, 0.68].forEach(lx => {
      const hLight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.08), this.materials.headlight);
      hLight.position.set(lx, 0.82, 2.16);
      cruiser.add(hLight);

      const tLight = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.08), this.materials.taillight);
      tLight.position.set(lx, 0.86, -2.16);
      cruiser.add(tLight);
    });

    // High-Intensity Aerodynamic Strobe Lightbar on roof
    const lightbar = new THREE.Group();
    lightbar.position.set(0, 1.62, -0.22);

    const barFrame = new THREE.Mesh(
      new RoundedBoxGeometry(1.36, 0.08, 0.26, 2, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.9, roughness: 0.2 })
    );
    lightbar.add(barFrame);

    const redStrobe = new THREE.Mesh(
      new RoundedBoxGeometry(0.56, 0.12, 0.22, 2, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xd50000, emissiveIntensity: 2.2 })
    );
    redStrobe.name = 'lightbarRed';
    redStrobe.position.set(-0.36, 0.05, 0);
    lightbar.add(redStrobe);

    const blueStrobe = new THREE.Mesh(
      new RoundedBoxGeometry(0.56, 0.12, 0.22, 2, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00b0ff, emissiveIntensity: 2.2 })
    );
    blueStrobe.name = 'lightbarBlue';
    blueStrobe.position.set(0.36, 0.05, 0);
    lightbar.add(blueStrobe);

    cruiser.add(lightbar);

    // Taiwanese Police Decal ("交通警察")
    const policeTex = this.createTextTexture('交通警察', '#ffffff', '#1b5e20', 36, 'POLICE 110');
    const decalMat = new THREE.MeshStandardMaterial({ map: policeTex, roughness: 0.3 });
    [-1.03, 1.03].forEach((dx, idx) => {
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.38), decalMat);
      decal.position.set(dx, 0.72, -0.15);
      decal.rotation.y = idx === 0 ? -Math.PI / 2 : Math.PI / 2;
      cruiser.add(decal);
    });

    // 4 Detailed Wheels with Chrome Alloy Rims
    const wheelMat = this.materials.tireRubber;
    [[-0.98, 1.32], [0.98, 1.32], [-0.98, -1.32], [0.98, -1.32]].forEach(([wx, wz]) => {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(wx, 0.34, wz);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 16), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.25, 12), this.materials.chrome);
      rim.rotation.z = Math.PI / 2;
      wheelGroup.add(wheel, rim);
      cruiser.add(wheelGroup);
    });

    cruiser.userData = {
      lightbarRed: redStrobe,
      lightbarBlue: blueStrobe,
      strobeTimer: 0
    };

    return cruiser;
  }

  // 30. Authentic Taiwanese Countdown Traffic Signal Pole (99秒超長倒數紅綠燈桿)
  createTrafficSignalPole(streetName = '中正路') {
    const poleGroup = new THREE.Group();
    poleGroup.name = 'trafficSignalPole';

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x455a64, metalness: 0.8, roughness: 0.3 });

    // Vertical Mast Pole (5.8m tall)
    const vertPole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 5.8, 12), steelMat);
    vertPole.position.y = 2.9;
    poleGroup.add(vertPole);

    // Cantilever Horizontal Mast Arm (Overhanging across traffic lanes)
    const armGeo = new THREE.CylinderGeometry(0.09, 0.11, 4.6, 12);
    armGeo.rotateZ(Math.PI / 2);
    const arm = new THREE.Mesh(armGeo, steelMat);
    arm.position.set(2.3, 5.4, 0);
    poleGroup.add(arm);

    // Diagonal support strut
    const strutGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.8, 8);
    strutGeo.rotateZ(Math.PI / 4);
    const strut = new THREE.Mesh(strutGeo, steelMat);
    strut.position.set(0.65, 4.75, 0);
    poleGroup.add(strut);

    // 3-Aspect Traffic Signal Head Box
    const boxGeo = new THREE.BoxGeometry(1.6, 0.6, 0.35);
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.5 });
    const headBox = new THREE.Mesh(boxGeo, boxMat);
    headBox.position.set(2.6, 5.3, 0);
    poleGroup.add(headBox);

    // Three Lights: Red, Yellow, Green
    const redLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xd50000, emissive: 0xff1744, emissiveIntensity: 2.2 })
    );
    redLight.position.set(2.1, 5.3, 0.16);
    poleGroup.add(redLight);

    const yellowLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x332200, emissive: 0x000000, emissiveIntensity: 0.1 })
    );
    yellowLight.position.set(2.6, 5.3, 0.16);
    poleGroup.add(yellowLight);

    const greenLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x003311, emissive: 0x000000, emissiveIntensity: 0.1 })
    );
    greenLight.position.set(3.1, 5.3, 0.16);
    poleGroup.add(greenLight);

    // Digital 7-Segment Countdown Timer Box beside lights
    const timerBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.6, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 })
    );
    timerBox.position.set(3.8, 5.3, 0);
    poleGroup.add(timerBox);

    // Dynamic 2D Canvas for Countdown Number
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#ff1744';
    ctx.font = 'bold 84px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('99', 64, 64);

    const timerTex = new THREE.CanvasTexture(canvas);
    const timerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.55, 0.52),
      new THREE.MeshBasicMaterial({ map: timerTex })
    );
    timerMesh.position.set(3.8, 5.3, 0.18);
    poleGroup.add(timerMesh);

    // Street Name Banner Sign (e.g. "中正路")
    const signTex = this.createTextTexture(streetName, '#00e5ff', '#ffffff', 36, 'ZHONGZHENG RD');
    const streetSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.45),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 })
    );
    streetSign.position.set(2.6, 4.65, 0.05);
    poleGroup.add(streetSign);

    poleGroup.userData = {
      redLight,
      yellowLight,
      greenLight,
      timerCanvas: canvas,
      timerCtx: ctx,
      timerTex,
      timerMesh,
      updateSignal: (seconds, state) => {
        // state: 'RED', 'YELLOW', 'GREEN'
        if (state === 'RED') {
          redLight.material.emissive.setHex(0xff1744);
          redLight.material.emissiveIntensity = 2.4;
          yellowLight.material.emissive.setHex(0x000000);
          yellowLight.material.emissiveIntensity = 0.1;
          greenLight.material.emissive.setHex(0x000000);
          greenLight.material.emissiveIntensity = 0.1;
          ctx.fillStyle = '#0a0a0a';
          ctx.fillRect(0, 0, 128, 128);
          ctx.fillStyle = seconds <= 3 ? '#ffea00' : '#ff1744';
          ctx.fillText(String(Math.max(1, Math.floor(seconds))).padStart(2, '0'), 64, 64);
        } else if (state === 'YELLOW') {
          redLight.material.emissive.setHex(0x000000);
          redLight.material.emissiveIntensity = 0.1;
          yellowLight.material.emissive.setHex(0xffea00);
          yellowLight.material.emissiveIntensity = 2.5;
          greenLight.material.emissive.setHex(0x000000);
          greenLight.material.emissiveIntensity = 0.1;
          ctx.fillStyle = '#0a0a0a';
          ctx.fillRect(0, 0, 128, 128);
          ctx.fillStyle = '#ffea00';
          ctx.fillText(String(Math.max(1, Math.floor(seconds))).padStart(2, '0'), 64, 64);
        } else {
          redLight.material.emissive.setHex(0x000000);
          redLight.material.emissiveIntensity = 0.1;
          yellowLight.material.emissive.setHex(0x000000);
          yellowLight.material.emissiveIntensity = 0.1;
          greenLight.material.emissive.setHex(0x00e676);
          greenLight.material.emissiveIntensity = 2.4;
          ctx.fillStyle = '#0a0a0a';
          ctx.fillRect(0, 0, 128, 128);
          ctx.fillStyle = '#00e676';
          ctx.fillText(String(Math.max(1, Math.floor(seconds))).padStart(2, '0'), 64, 64);
        }
        timerTex.needsUpdate = true;
      }
    };

    return poleGroup;
  }

  // 31. Tainan Dongmen Roundabout Central Island (台南東門圓環綠島與七路放射指標)
  createTainanRoundaboutCenter() {
    const roundabout = new THREE.Group();
    roundabout.name = 'tainanRoundabout';

    // Circular Curb Raised Island
    const curbGeo = new THREE.CylinderGeometry(5.0, 5.2, 0.45, 32);
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x9e9e9e, roughness: 0.8 });
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.y = 0.22;
    roundabout.add(curb);

    // Green Grass Mound
    const grassGeo = new THREE.CylinderGeometry(4.75, 4.85, 0.2, 32);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.75 });
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.position.y = 0.45;
    roundabout.add(grass);

    // Central Banyan Tree / Tropical Palm Canopy
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.45, 4.2, 10),
      new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.9 })
    );
    trunk.position.y = 2.4;
    roundabout.add(trunk);

    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.7 });
    [
      [0, 4.8, 0, 1.8],
      [-0.8, 4.5, 0.6, 1.4],
      [0.8, 4.4, -0.7, 1.4],
      [0.6, 4.6, 0.8, 1.3]
    ].forEach(([fx, fy, fz, fr]) => {
      const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(fr, 1), foliageMat);
      foliage.position.set(fx, fy, fz);
      roundabout.add(foliage);
    });

    // Historic Stone Monument: "台南東門圓環"
    const obeliskGeo = new THREE.BoxGeometry(0.9, 2.2, 0.6);
    const obeliskMat = new THREE.MeshStandardMaterial({ color: 0xbdbdbd, roughness: 0.85 });
    const obelisk = new THREE.Mesh(obeliskGeo, obeliskMat);
    obelisk.position.set(0, 1.5, 1.8);
    roundabout.add(obelisk);

    const monTex = this.createTextTexture('東門圓環', '#795548', '#ffffff', 32, '台南歷史地標');
    const monSign = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.6), new THREE.MeshBasicMaterial({ map: monTex }));
    monSign.position.set(0, 1.6, 2.12);
    roundabout.add(monSign);

    // 6 Radial Guide Signs (六向放射出口路標)
    const exits = [
      { name: '府前路一段', angle: 0 },
      { name: '北門路一段', angle: Math.PI / 3 },
      { name: '青年路', angle: (2 * Math.PI) / 3 },
      { name: '東門路一段', angle: Math.PI },
      { name: '開山路', angle: (4 * Math.PI) / 3 },
      { name: '大同路一段', angle: (5 * Math.PI) / 3 }
    ];

    exits.forEach(ex => {
      const gantry = new THREE.Group();
      gantry.rotation.y = ex.angle;

      const pPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 8), this.materials.chrome);
      pPost.position.set(3.8, 1.4, 0);
      gantry.add(pPost);

      const eSignTex = this.createTextTexture(ex.name, '#0277bd', '#ffffff', 28, '出口 EX');
      const eSign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.4), new THREE.MeshStandardMaterial({ map: eSignTex }));
      eSign.position.set(3.8, 2.5, 0);
      eSign.rotation.y = Math.PI / 2;
      gantry.add(eSign);

      roundabout.add(gantry);
    });

    return roundabout;
  }

  // 32. Taiwanese Roadside Banquet (廟口路邊辦桌流水席紅圓桌路障與飛散龍蝦冷盤)
  createRoadsideBanquet() {
    const banquet = new THREE.Group();
    banquet.name = 'roadsideBanquet';

    // 1. Semi-transparent Striped Canopy Tent (桃紅與天空藍相間條紋塑膠大棚架)
    const tentWidth = 4.6;
    const tentLength = 6.2;
    const tentHeight = 2.9;

    // Galvanized tubular steel legs
    const poleGeo = new THREE.CylinderGeometry(0.04, 0.04, tentHeight, 8);
    const poleMat = this.materials.chrome;
    [
      [-tentWidth / 2, tentHeight / 2, -tentLength / 2],
      [tentWidth / 2, tentHeight / 2, -tentLength / 2],
      [-tentWidth / 2, tentHeight / 2, tentLength / 2],
      [tentWidth / 2, tentHeight / 2, tentLength / 2]
    ].forEach(([px, py, pz]) => {
      const p = new THREE.Mesh(poleGeo, poleMat);
      p.position.set(px, py, pz);
      banquet.add(p);
    });

    // Striped Canvas Canopy Roof
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-tentWidth / 2 - 0.2, 0);
    roofShape.lineTo(0, 0.75);
    roofShape.lineTo(tentWidth / 2 + 0.2, 0);
    roofShape.lineTo(tentWidth / 2 + 0.15, -0.2);
    roofShape.lineTo(-tentWidth / 2 - 0.15, -0.2);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: tentLength + 0.4, bevelEnabled: false });
    roofGeo.translate(0, tentHeight, -(tentLength + 0.4) / 2);
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0xff4081,
      roughness: 0.6,
      side: THREE.DoubleSide
    });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    banquet.add(roof);

    // Cyan blue accent stripes along the canopy
    const stripeGeo = new THREE.BoxGeometry(tentWidth + 0.5, 0.08, 0.4);
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    [-tentLength / 3, 0, tentLength / 3].forEach(sz => {
      const str = new THREE.Mesh(stripeGeo, stripeMat);
      str.position.set(0, tentHeight + 0.38, sz);
      banquet.add(str);
    });

    // Hanging Festive Red Lanterns (大紅燈籠)
    const lanternMat = new THREE.MeshStandardMaterial({ color: 0xd50000, roughness: 0.4, emissive: 0xd50000, emissiveIntensity: 0.3 });
    [-tentWidth / 2, tentWidth / 2].forEach(lx => {
      [-tentLength / 2, 0, tentLength / 2].forEach(lz => {
        const lant = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), lanternMat);
        lant.position.set(lx, tentHeight - 0.2, lz);
        banquet.add(lant);
      });
    });

    const dynamicProps = [];

    // Helper for Red Plastic Round Stool (紅色塑膠圓凳)
    const createStool = (x, z) => {
      const stoolGroup = new THREE.Group();
      stoolGroup.position.set(x, 0, z);

      const seatMat = new THREE.MeshStandardMaterial({ color: 0xd50000, roughness: 0.3 });
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 12), seatMat);
      seat.position.y = 0.45;
      stoolGroup.add(seat);

      // 4 Tapered legs
      const legGeo = new THREE.CylinderGeometry(0.02, 0.015, 0.45, 6);
      [
        [-0.1, 0.22, -0.1],
        [0.1, 0.22, -0.1],
        [-0.1, 0.22, 0.1],
        [0.1, 0.22, 0.1]
      ].forEach(([lx, ly, lz]) => {
        const leg = new THREE.Mesh(legGeo, seatMat);
        leg.position.set(lx, ly, lz);
        stoolGroup.add(leg);
      });

      banquet.add(stoolGroup);
      dynamicProps.push({ obj: stoolGroup, initPos: new THREE.Vector3(x, 0, z), rot: 0, isStool: true });
    };

    // Helper for Foldable Big Red Table (經典大紅圓桌與酒席名菜)
    const createTable = (cx, cz, isFirstTable) => {
      const tableGroup = new THREE.Group();
      tableGroup.position.set(cx, 0, cz);

      // Red round tabletop
      const topGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.06, 24);
      const topMat = new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.25, metalness: 0.1 });
      const tableTop = new THREE.Mesh(topGeo, topMat);
      tableTop.position.y = 0.75;
      tableGroup.add(tableTop);

      // Metal folding legs
      const standGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.75, 8);
      const standMat = this.materials.chrome;
      const leg1 = new THREE.Mesh(standGeo, standMat);
      leg1.position.set(-0.25, 0.375, 0);
      leg1.rotation.z = 0.25;
      tableGroup.add(leg1);

      const leg2 = new THREE.Mesh(standGeo, standMat);
      leg2.position.set(0.25, 0.375, 0);
      leg2.rotation.z = -0.25;
      tableGroup.add(leg2);

      // Feast Dishes on Table
      // 1. Lobster Cold Platter (龍蝦沙拉冷盤大拼盤)
      const platter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.32, 0.03, 16),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
      );
      platter.position.set(0, 0.8, 0);
      tableGroup.add(platter);

      // Lobster Meat Pieces (橘紅色龍蝦肉球)
      const lobsterMat = new THREE.MeshStandardMaterial({ color: 0xff5722, roughness: 0.4 });
      for (let i = 0; i < 5; i++) {
        const lob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), lobsterMat);
        const ang = (i * Math.PI * 2) / 5;
        lob.position.set(Math.cos(ang) * 0.16, 0.83, Math.sin(ang) * 0.16);
        tableGroup.add(lob);
      }

      // 2. Red Crab Sticky Rice Steamer (紅蟳米糕竹蒸籠)
      const steamerMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 });
      const steamer = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12), steamerMat);
      steamer.position.set(0.42, 0.82, -0.2);
      tableGroup.add(steamer);

      const crabShell = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 6, 6),
        new THREE.MeshStandardMaterial({ color: 0xd84315 })
      );
      crabShell.position.set(0.42, 0.88, -0.2);
      crabShell.scale.set(1.4, 0.5, 1.1);
      tableGroup.add(crabShell);

      // 3. Black-Bone Chicken Soup Pot (烏骨雞湯陶瓷深盅)
      const soupPotMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.3 });
      const soupPot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.14, 12), soupPotMat);
      soupPot.position.set(-0.38, 0.84, 0.22);
      tableGroup.add(soupPot);

      // Disposable red plastic bowls & chopsticks
      const bowlMat = new THREE.MeshStandardMaterial({ color: 0xff1744 });
      for (let b = 0; b < 6; b++) {
        const ang = (b * Math.PI * 2) / 6;
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.04, 8), bowlMat);
        bowl.position.set(Math.cos(ang) * 0.65, 0.8, Math.sin(ang) * 0.65);
        tableGroup.add(bowl);
      }

      banquet.add(tableGroup);
      dynamicProps.push({ obj: tableGroup, initPos: new THREE.Vector3(cx, 0, cz), rot: 0, isTable: true });

      // Surrounding Red Stools
      for (let s = 0; s < 5; s++) {
        const ang = (s * Math.PI * 2) / 5;
        createStool(cx + Math.cos(ang) * 1.15, cz + Math.sin(ang) * 1.15);
      }
    };

    // Table 1 & Table 2
    createTable(0, -1.6, true);
    createTable(0, 1.6, false);

    // 2. Master Chef's Steamer Tower (總鋪師不鏽鋼大蒸籠)
    const chefArea = new THREE.Group();
    chefArea.position.set(tentWidth / 2 - 0.7, 0, 0);

    const burner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.42, 0.3, 12),
      new THREE.MeshStandardMaterial({ color: 0x424242, metalness: 0.8 })
    );
    burner.position.y = 0.15;
    chefArea.add(burner);

    // Multi-tier stainless steel steamers
    for (let t = 0; t < 3; t++) {
      const tier = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14),
        new THREE.MeshStandardMaterial({ color: 0xe0e0e0, metalness: 0.85, roughness: 0.25 })
      );
      tier.position.y = 0.44 + t * 0.3;
      chefArea.add(tier);
    }

    // Steamer conical lid
    const lid = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 0.22, 14),
      new THREE.MeshStandardMaterial({ color: 0xeeeeee, metalness: 0.9, roughness: 0.2 })
    );
    lid.position.y = 1.45;
    chefArea.add(lid);

    banquet.add(chefArea);

    banquet.userData = {
      dynamicProps,
      isFlipped: false,
      dodgeAwarded: false,
      scatterProps: () => {
        dynamicProps.forEach((p, idx) => {
          const randAngle = Math.random() * Math.PI * 2;
          const force = 1.2 + Math.random() * 2.5;
          p.obj.position.x += Math.cos(randAngle) * force;
          p.obj.position.z += Math.sin(randAngle) * force;
          p.obj.position.y = Math.random() * 0.2;
          p.obj.rotation.x = (Math.random() - 0.5) * 1.8;
          p.obj.rotation.z = (Math.random() - 0.5) * 1.8;
          p.obj.rotation.y += Math.random() * 2.0;
        });
      }
    };

    return banquet;
  }

  // 33. Taiwan Railway Level Crossing (台鐵路面平交道與黑黃斑馬紋自動遮斷桿)
  createRailwayCrossing() {
    const crossing = new THREE.Group();
    crossing.name = 'railwayCrossing';

    // 1. Rubber Crossing Bed across street (平交道防滑橡膠板與鐵軌枕木)
    const bedWidth = 14.0;
    const bedLength = 4.2;
    const bedGeo = new THREE.BoxGeometry(bedWidth, 0.05, bedLength);
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.9 });
    const bed = new THREE.Mesh(bedGeo, bedMat);
    bed.position.y = 0.025;
    crossing.add(bed);

    // Yellow Caution Safety Lines on Road
    const yellowStripeMat = new THREE.MeshBasicMaterial({ color: 0xffea00 });
    [-bedLength / 2, bedLength / 2].forEach(zy => {
      const yLine = new THREE.Mesh(new THREE.BoxGeometry(bedWidth, 0.06, 0.22), yellowStripeMat);
      yLine.position.set(0, 0.035, zy);
      crossing.add(yLine);
    });

    // Twin Steel Tracks (雙軌鋼軌)
    const trackGeo = new THREE.BoxGeometry(bedWidth + 20.0, 0.08, 0.1);
    const trackMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, metalness: 0.9, roughness: 0.3 });
    [-0.75, 0.75].forEach(tz => {
      const rail = new THREE.Mesh(trackGeo, trackMat);
      rail.position.set(0, 0.065, tz);
      crossing.add(rail);
    });

    // 2. Crossing Warning Posts on Both Sides (左右兩側平交道號誌機)
    const redLightL1 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0x000000 }));
    const redLightL2 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0x000000 }));
    const redLightR1 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0x000000 }));
    const redLightR2 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0x000000 }));

    const barrierPivotL = new THREE.Group();
    const barrierPivotR = new THREE.Group();

    [-6.4, 6.4].forEach((postX, pIdx) => {
      const postGroup = new THREE.Group();
      postGroup.position.set(postX, 0, pIdx === 0 ? -bedLength / 2 - 0.4 : bedLength / 2 + 0.4);

      // Black & Yellow Zebra Striped Mast
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.09, 3.4, 10),
        new THREE.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.5 })
      );
      mast.position.y = 1.7;
      postGroup.add(mast);

      // "停看聽" Railroad Crossbuck Sign (平交道交叉標誌)
      const crossArmGeo = new THREE.BoxGeometry(1.3, 0.18, 0.04);
      const crossMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
      const arm1 = new THREE.Mesh(crossArmGeo, crossMat);
      arm1.position.set(0, 2.7, 0.05);
      arm1.rotation.z = Math.PI / 4;
      postGroup.add(arm1);

      const arm2 = new THREE.Mesh(crossArmGeo, crossMat);
      arm2.position.set(0, 2.7, 0.05);
      arm2.rotation.z = -Math.PI / 4;
      postGroup.add(arm2);

      // Dual Red Warning Lights
      const flasherCross = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.06), this.materials.chrome);
      flasherCross.position.set(0, 2.25, 0.08);
      postGroup.add(flasherCross);

      const l1 = pIdx === 0 ? redLightL1 : redLightR1;
      const l2 = pIdx === 0 ? redLightL2 : redLightR2;
      l1.position.set(-0.35, 2.25, 0.12);
      l2.position.set(0.35, 2.25, 0.12);
      postGroup.add(l1);
      postGroup.add(l2);

      // Speaker Box on Mast Top
      const speaker = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.24, 8), this.materials.metalDark);
      speaker.position.set(0, 3.45, 0);
      postGroup.add(speaker);

      // Barrier Gate Mechanism Box
      const motorBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.7, 0.4),
        new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.6 })
      );
      motorBox.position.set(0, 0.85, 0);
      postGroup.add(motorBox);

      // Automatic Descending Barrier Arm (黑黃相間反光斜紋遮斷桿)
      const pivot = pIdx === 0 ? barrierPivotL : barrierPivotR;
      pivot.position.set(pIdx === 0 ? 0.2 : -0.2, 0.95, 0);

      const armLength = 6.2;
      const armGeo = new THREE.BoxGeometry(armLength, 0.09, 0.06);
      const armMat = new THREE.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.4 });
      const barrierArm = new THREE.Mesh(armGeo, armMat);
      barrierArm.position.set(pIdx === 0 ? armLength / 2 : -armLength / 2, 0, 0);
      pivot.add(barrierArm);

      // Black stripes on barrier arm
      for (let s = 1; s < 6; s++) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.096, 0.066),
          new THREE.MeshBasicMaterial({ color: 0x111111 })
        );
        const sx = pIdx === 0 ? s * 1.05 : -s * 1.05;
        stripe.position.set(sx, 0, 0);
        pivot.add(stripe);
      }

      // Red flashing LED bulb on barrier tip
      const tipLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xff1744 })
      );
      tipLed.position.set(pIdx === 0 ? armLength : -armLength, 0, 0);
      pivot.add(tipLed);

      // Initial angle: 90 deg (upright vertical open)
      pivot.rotation.z = pIdx === 0 ? Math.PI / 2 : -Math.PI / 2;

      postGroup.add(pivot);
      crossing.add(postGroup);
    });

    crossing.userData = {
      barrierPivotL,
      barrierPivotR,
      redLightL1,
      redLightL2,
      redLightR1,
      redLightR2,
      barrierAngle: 1.0, // 1.0 = upright open, 0.0 = lowered horizontal
      setBarrierProgress: (prog) => {
        // prog: 1.0 (fully open upright) to 0.0 (fully lowered horizontal)
        crossing.userData.barrierAngle = prog;
        barrierPivotL.rotation.z = prog * (Math.PI / 2);
        barrierPivotR.rotation.z = -prog * (Math.PI / 2);
      },
      updateFlashers: (active, phase) => {
        if (!active) {
          redLightL1.material.emissive.setHex(0x000000);
          redLightL2.material.emissive.setHex(0x000000);
          redLightR1.material.emissive.setHex(0x000000);
          redLightR2.material.emissive.setHex(0x000000);
          return;
        }
        const stateA = phase % 2 === 0;
        const colOn = 0xff1744;
        const colOff = 0x000000;
        redLightL1.material.emissive.setHex(stateA ? colOn : colOff);
        redLightL1.material.emissiveIntensity = stateA ? 2.5 : 0;
        redLightL2.material.emissive.setHex(!stateA ? colOn : colOff);
        redLightL2.material.emissiveIntensity = !stateA ? 2.5 : 0;
        redLightR1.material.emissive.setHex(stateA ? colOn : colOff);
        redLightR1.material.emissiveIntensity = stateA ? 2.5 : 0;
        redLightR2.material.emissive.setHex(!stateA ? colOn : colOff);
        redLightR2.material.emissiveIntensity = !stateA ? 2.5 : 0;
      }
    };

    return crossing;
  }

  // 34. Taiwan Railway TRA Express Train EMU3000 (台鐵自強號柴電高速列車)
  createExpressTrain() {
    const train = new THREE.Group();
    train.name = 'expressTrain';

    const trainLen = 22.0;
    const trainW = 2.7;
    const trainH = 3.2;

    // Aerodynamic Streamlined Body (Pure White with TRA Black & Red Trim)
    const bodyGeo = new THREE.BoxGeometry(trainLen, trainH, trainW);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xf5f5f5,
      roughness: 0.35,
      metalness: 0.15
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = trainH / 2 + 0.45;
    train.add(body);

    // Front Nose Wedge Streamline
    const noseGeo = new THREE.ConeGeometry(1.6, 2.5, 4);
    noseGeo.rotateZ(-Math.PI / 2);
    const nose = new THREE.Mesh(noseGeo, bodyMat);
    nose.position.set(trainLen / 2 + 1.1, trainH / 2 + 0.35, 0);
    train.add(nose);

    // Matte Black Window Ribbon (車身黑色側窗飾帶)
    const windowRibbon = new THREE.Mesh(
      new THREE.BoxGeometry(trainLen - 2.5, 0.75, trainW + 0.04),
      new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 })
    );
    windowRibbon.position.set(0, trainH / 2 + 0.65, 0);
    train.add(windowRibbon);

    // Iconic Red Racing Line (台鐵紅線條)
    const redStripe = new THREE.Mesh(
      new THREE.BoxGeometry(trainLen + 1.2, 0.12, trainW + 0.06),
      new THREE.MeshStandardMaterial({ color: 0xd50000, roughness: 0.3 })
    );
    redStripe.position.set(0.5, trainH / 2 + 0.15, 0);
    train.add(redStripe);

    // High-Intensity Dual LED Headlights (高亮度車頭大燈)
    const headlightL = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    headlightL.position.set(trainLen / 2 + 1.8, 1.3, -0.65);
    train.add(headlightL);

    const headlightR = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    headlightR.position.set(trainLen / 2 + 1.8, 1.3, 0.65);
    train.add(headlightR);

    // Headlight Beam Cone Light
    const spotLight = new THREE.SpotLight(0xffeedd, 3.5, 38, Math.PI / 6, 0.4);
    spotLight.position.set(trainLen / 2 + 1.9, 1.4, 0);
    spotLight.target.position.set(trainLen / 2 + 25, 0.5, 0);
    train.add(spotLight);
    train.add(spotLight.target);

    // Train Bogies Wheels (鐵道雙轉向架鋼輪)
    const wheelMat = this.materials.metalDark;
    [-7.5, 7.5].forEach(bx => {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.35, 2.2), wheelMat);
      bogie.position.set(bx, 0.35, 0);
      train.add(bogie);

      [-1.0, 1.0].forEach(wx => {
        [-1.15, 1.15].forEach(wz => {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.14, 12), this.materials.chrome);
          wheel.rotation.x = Math.PI / 2;
          wheel.position.set(bx + wx, 0.38, wz);
          train.add(wheel);
        });
      });
    });

    return train;
  }

  // 35. Mudguard Decal Swapping Utility (阿明車行擋泥板女神/貼紙動態切換)
  updateScooterMudguard(scooterMesh, style = 'dream') {
    if (!scooterMesh) return;
    const mudguard = scooterMesh.getObjectByName('scooterMudguard');
    if (!mudguard) return;

    let title = '追夢人';
    let bg = '#e91e63';
    let sub = '莫忘初衷';
    if (style === 'queen') {
      title = '擋泥板女神';
      bg = '#880e4f';
      sub = '♥ 永遠的偶像 ♥';
    } else if (style === 'try_me') {
      title = '檢舉我試試';
      bg = '#b71c1c';
      sub = '不怕死的來';
    }

    const tex = this.createTextTexture(title, bg, '#ffffff', 34, sub);
    mudguard.material.map = tex;
    mudguard.material.needsUpdate = true;
  }

  // 36. Uncle Ming's Tire Pressure & Maintenance Pitstop (大眾機車行阿明自助打氣站)
  createAirCompressor() {
    const group = new THREE.Group();
    group.name = 'airPitstop';

    // Yellow Air Compressor Tank
    const tankGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.72, 16);
    const tankMat = new THREE.MeshStandardMaterial({ color: 0xfbc02d, roughness: 0.35, metalness: 0.5 });
    const tank = new THREE.Mesh(tankGeo, tankMat);
    tank.position.y = 0.42;
    group.add(tank);

    // Motor Pump on top
    const motor = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.22, 0.26),
      new THREE.MeshStandardMaterial({ color: 0x37474f, metalness: 0.7 })
    );
    motor.position.set(0, 0.88, 0);
    group.add(motor);

    // PSI Gauge dial
    const gauge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.03, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
    );
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(0, 1.02, 0.12);
    group.add(gauge);

    // Black coiled rubber hose
    const hose = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.025, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 })
    );
    hose.position.set(0.26, 0.45, 0);
    group.add(hose);

    // Top Signboard
    const signTex = this.createTextTexture('自助打氣', '#f57f17', '#ffffff', 32, 'FREE AIR');
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.32, 0.04),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(0, 1.35, 0);
    group.add(sign);

    // Ground aura ring marking pitstop trigger area
    const auraGeo = new THREE.RingGeometry(0.9, 1.35, 32);
    auraGeo.rotateX(-Math.PI / 2);
    const auraMat = new THREE.MeshBasicMaterial({
      color: 0x00e676,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45
    });
    const aura = new THREE.Mesh(auraGeo, auraMat);
    aura.position.y = 0.02;
    group.add(aura);
    group.userData = { auraRing: aura };

    return group;
  }

  // 37. Roadside Sobriety Police Checkpoint (路口酒測臨檢站)
  createSobrietyCheckpoint() {
    const group = new THREE.Group();
    group.name = 'sobrietyCheckpoint';

    // Police Signboard Barrier
    const signTex = this.createTextTexture('酒測臨檢', '#1565c0', '#ffffff', 34, '停車受檢 POLICE');
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.5, 0.06),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.3 })
    );
    signBoard.position.set(0, 0.9, 0);
    group.add(signBoard);

    // Barrier Legs
    const legMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    [-0.65, 0.65].forEach(lx => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9), legMat);
      leg.position.set(lx, 0.45, 0);
      group.add(leg);
    });

    // Flashing Blue/Red Police LED Beacon
    const beaconLight = new THREE.PointLight(0x00e5ff, 2.5, 12);
    beaconLight.position.set(0, 1.25, 0);
    group.add(beaconLight);

    const redLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff1744 })
    );
    redLed.position.set(-0.25, 1.22, 0);
    group.add(redLed);

    const blueLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    blueLed.position.set(0.25, 1.22, 0);
    group.add(blueLed);

    // Reflective Traffic Cones
    [-1.8, -1.0, 1.0, 1.8].forEach(cx => {
      const cone = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.26), new THREE.MeshStandardMaterial({ color: 0xff3d00 }));
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.55, 12), new THREE.MeshStandardMaterial({ color: 0xff3d00 }));
      body.position.y = 0.27;
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.14, 12), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      stripe.position.y = 0.28;
      cone.add(base, body, stripe);
      cone.position.set(cx, 0, 0.65);
      group.add(cone);
    });

    group.userData = {
      beaconLight,
      redLed,
      blueLed,
      timer: 0
    };

    return group;
  }

  // 30. Taipower Landscape Transformer Box & Stunt Ramp (台電彩繪山水變電箱與特技跳台)
  createTaipowerTransformerBox() {
    const group = new THREE.Group();
    group.name = 'taipowerTransformerBox';
    group.userData = { type: 'transformerBox', jumped: false };

    // 1. Concrete Foundation Plinth (混凝土基座，帶黃黑相間警示條)
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x9e9e9e, roughness: 0.9 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.35, 1.3), baseMat);
    base.position.set(0, 0.175, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    // Yellow & Black hazard warning curb trim
    const curbTex = this.createHazardStripeCanvasTexture();
    const curbTrim = new THREE.Mesh(
      new THREE.BoxGeometry(1.82, 0.12, 1.32),
      new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.5 })
    );
    curbTrim.position.set(0, 0.06, 0);
    group.add(curbTrim);

    // 2. Attached Steel Incline Ramp (鍍鋅防滑鋼板斜坡 - 供騎士極限特技起跳)
    const rampGroup = new THREE.Group();
    rampGroup.name = 'transformerRamp';
    const rampMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.08, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x546e7a, metalness: 0.8, roughness: 0.3 })
    );
    rampMesh.rotation.x = Math.atan2(0.35, 1.2); // ~16 deg incline
    rampMesh.position.set(0, 0.18, 0.95);
    rampGroup.add(rampMesh);
    group.add(rampGroup);

    // 3. Dark Green Steel Twin Transformer Cabinets (雙門重裝綠色鋼製變電箱主體)
    const cabMat = new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.55, metalness: 0.35 });
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.35, 0.95), cabMat);
    cabinet.position.set(0, 1.02, -0.05);
    cabinet.castShadow = true;
    group.add(cabinet);

    // Cabinet Top Bevel Lid
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(1.56, 0.08, 1.02),
      new THREE.MeshStandardMaterial({ color: 0x0f2a1d, roughness: 0.5 })
    );
    lid.position.set(0, 1.72, -0.05);
    group.add(lid);

    // Lifting Eyelets (吊掛起重環)
    [-0.55, 0.55].forEach(ex => {
      const eye = new THREE.Mesh(
        new THREE.TorusGeometry(0.045, 0.012, 8, 12),
        new THREE.MeshStandardMaterial({ color: 0x37474f, metalness: 0.9, roughness: 0.2 })
      );
      eye.position.set(ex, 1.8, -0.05);
      group.add(eye);
    });

    // 4. Scenic Taiwanese Mountain Landscape Mural (經典台灣山水彩繪面)
    const muralTex = this.createLandscapeMuralCanvasTexture();
    const muralPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 1.15),
      new THREE.MeshStandardMaterial({ map: muralTex, roughness: 0.4 })
    );
    muralPlate.position.set(0, 1.02, 0.43);
    muralPlate.name = 'landscapeMural';
    group.add(muralPlate);

    // 5. High-Voltage Danger Decal (⚡ 高壓電危險 69,000V)
    const dangerTex = this.createTextTexture('⚡ 高壓危險', '#fbc02d', '#b71c1c', 28, '嚴禁靠近 69KV');
    const dangerPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.24, 0.02),
      new THREE.MeshStandardMaterial({ map: dangerTex, roughness: 0.3 })
    );
    dangerPlate.position.set(0, 1.45, 0.44);
    group.add(dangerPlate);

    // 6. Electric Arc Emissive Mesh (觸電電弧閃光)
    const arcGeo = new THREE.SphereGeometry(0.35, 8, 8);
    const arcMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.0 });
    const arcMesh = new THREE.Mesh(arcGeo, arcMat);
    arcMesh.position.set(0, 1.0, 0.4);
    arcMesh.name = 'electricArc';
    group.add(arcMesh);

    return group;
  }

  // 31. Wheeled Municipal Recycling Bin (環保局雙輪資源回收子母桶)
  createRecyclingBin(color = 0xffd600) {
    const group = new THREE.Group();
    group.name = 'recyclingBin';
    group.userData = { type: 'recyclingBin', hit: false, dodgeAwarded: false };

    // Molded Polyethylene Bin Body with reinforcement ribs
    const bodyGeo = new THREE.BoxGeometry(0.75, 1.05, 0.65);
    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.1 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.set(0, 0.65, 0);
    body.castShadow = true;
    group.add(body);

    // Ribbed reinforcement rings
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.79, 0.06, 0.69),
      new THREE.MeshStandardMaterial({ color: typeof color === 'number' ? color : 0xffd600, roughness: 0.5 })
    );
    rib.position.set(0, 0.65, 0);
    group.add(rib);

    // Hinged Lid (可掀式桶蓋)
    const lidGroup = new THREE.Group();
    lidGroup.name = 'binLid';
    lidGroup.position.set(0, 1.18, -0.32);
    const lidMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.08, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.5 })
    );
    lidMesh.position.set(0, 0.04, 0.32);
    const lidHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.3, 6),
      this.materials.blackPlastic
    );
    lidHandle.rotation.z = Math.PI / 2;
    lidHandle.position.set(0, 0.1, 0.55);
    lidGroup.add(lidMesh, lidHandle);
    group.add(lidGroup);

    // Decal: EPA 4-in-1 Recycling Logo (資源回收標誌)
    const epaTex = this.createTextTexture('♻️ 資源回收', '#2e7d32', '#ffffff', 28, '四合一回收');
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.4, 0.35),
      new THREE.MeshStandardMaterial({ map: epaTex, roughness: 0.3 })
    );
    decal.position.set(0, 0.72, 0.33);
    group.add(decal);

    // Two Rubber Wheels on Steel Axle
    const axle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.88, 8),
      this.materials.chrome
    );
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, 0.16, -0.26);
    group.add(axle);

    [-0.44, 0.44].forEach(wx => {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.07, 12),
        this.materials.tireRubber
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.16, -0.26);
      group.add(wheel);
    });

    return group;
  }

  // 32. Corrugated Galvanized Iron Roof Sheet Stunt Ramp (防颱浪板/鐵皮特技跳台)
  createCorrugatedSheetHazard() {
    const group = new THREE.Group();
    group.name = 'corrugatedSheetHazard';
    group.userData = { type: 'corrugatedSheet', jumpAwarded: false };

    // Support Sandbags / Brick Wedge
    const sandbagMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.9 });
    const sandbag = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.28, 0.6), sandbagMat);
    sandbag.position.set(0, 0.14, -0.6);
    group.add(sandbag);

    // Corrugated Wave Sheet Surface (波浪鍍鋅鐵皮)
    const sheetGeo = new THREE.PlaneGeometry(1.8, 2.2, 18, 4);
    const posAttr = sheetGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const zWave = Math.sin(x * 16) * 0.035;
      posAttr.setZ(i, zWave);
    }
    sheetGeo.computeVertexNormals();

    const sheetMat = new THREE.MeshStandardMaterial({
      color: 0x78909c,
      metalness: 0.75,
      roughness: 0.35,
      side: THREE.DoubleSide
    });
    const sheet = new THREE.Mesh(sheetGeo, sheetMat);
    sheet.name = 'corrugatedSheet';
    sheet.rotation.x = -Math.PI / 2 + 0.38; // ~22 deg ramp angle
    sheet.position.set(0, 0.42, 0);
    sheet.castShadow = true;
    group.add(sheet);

    // Hazard Red Ribbon / Caution Flag on Corner
    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.35, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xd50000, roughness: 0.6 })
    );
    ribbon.position.set(0.9, 0.8, -0.9);
    ribbon.rotation.z = 0.25;
    group.add(ribbon);

    return group;
  }

  // 33. Taipei Smart Bus Stop Shelter (都會智慧型公車候車亭)
  createBusStopShelter() {
    const group = new THREE.Group();
    group.name = 'busStopShelter';
    group.userData = { type: 'busStop', approached: false };

    // Steel Support Pillars
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x263238, metalness: 0.8, roughness: 0.3 });
    [-1.8, 1.8].forEach(px => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 10), pillarMat);
      pillar.position.set(px, 1.3, -0.6);
      group.add(pillar);
    });

    // Cantilever Roof Canopy (弧形防雨玻璃頂篷)
    const canopyGeo = new THREE.BoxGeometry(4.2, 0.08, 1.6);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x006064,
      transparent: true,
      opacity: 0.7,
      roughness: 0.1
    });
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.set(0, 2.65, 0);
    group.add(canopy);

    // Waiting Bench (不鏽鋼候車長椅)
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.06, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xb0bec5, metalness: 0.7, roughness: 0.2 })
    );
    bench.position.set(0, 0.45, -0.5);
    group.add(bench);

    // Dynamic LED Bus Route Arrival Display Screen (動態公車路線到站顯示看板)
    const ledTex = this.createTextTexture('307 往板橋 即將進站', '#000000', '#ffd600', 28, '299 往輔大 3分');
    const ledScreen = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.38, 0.08),
      new THREE.MeshStandardMaterial({ map: ledTex, emissive: 0xffd600, emissiveIntensity: 0.6 })
    );
    ledScreen.name = 'busDynamicLed';
    ledScreen.position.set(0, 2.2, -0.55);
    group.add(ledScreen);

    // Waiting Commuter NPC with Umbrella (等公車站客)
    const passenger = new THREE.Group();
    passenger.name = 'shelterPassenger';
    passenger.position.set(0.8, 0, -0.45);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0x1565c0 }));
    body.position.y = 0.95;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), this.materials.skin);
    head.position.y = 1.55;
    const umbrella = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.22, 10), new THREE.MeshStandardMaterial({ color: 0xf57c00 }));
    umbrella.position.set(0.15, 1.78, 0.08);
    passenger.add(body, head, umbrella);
    group.add(passenger);

    return group;
  }

  // 34. Taiwanese Gas Cylinder Motorcycle & Gas Master Uncle (瓦斯行阿伯載鋼瓶野狼機車)
  createGasCylinderScooter() {
    const group = new THREE.Group();
    group.name = 'gasCylinderScooter';
    group.userData = {
      type: 'gasScooter',
      speed: 6.8, // ~24 km/h
      draftAwarded: false,
      honkGreeted: false,
      leaking: false
    };

    // Motorcycle Backbone Frame & Chrome Engine
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1a237e, metalness: 0.7, roughness: 0.25 });
    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.42), this.materials.chrome);
    engine.position.set(0, 0.42, 0.1);
    group.add(engine);

    // Teardrop Sapphire Fuel Tank (經典野狼油箱)
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.58, 12), frameMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, 0.78, 0.25);
    group.add(tank);

    // Long Flat Seat
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.65), this.materials.blackPlastic);
    seat.position.set(0, 0.76, -0.28);
    group.add(seat);

    // Spoke Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.1, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const fw = new THREE.Mesh(wheelGeo, this.materials.tireRubber);
    fw.position.set(0, 0.24, 0.72);
    const rw = new THREE.Mesh(wheelGeo, this.materials.tireRubber);
    rw.position.set(0, 0.24, -0.68);
    group.add(fw, rw);

    // Chrome Exhaust Pipe
    const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.95, 8), this.materials.chrome);
    exh.rotation.x = Math.PI / 2;
    exh.position.set(0.22, 0.25, -0.25);
    group.add(exh);

    // Heavy-Duty Welded Iron Gas Rack (加長重型鐵焊貨架)
    const rackMat = new THREE.MeshStandardMaterial({ color: 0x37474f, metalness: 0.8, roughness: 0.4 });
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.82), rackMat);
    rack.position.set(0, 0.75, -0.85);
    rack.name = 'gasRack';
    group.add(rack);

    // 4 Stamped Steel LPG Propane Cylinders (20KG 瓦斯鋼瓶)
    const cylMat = new THREE.MeshStandardMaterial({ color: 0x546e7a, metalness: 0.5, roughness: 0.45 });
    const valveMat = new THREE.MeshStandardMaterial({ color: 0xd4ac0d, metalness: 0.8, roughness: 0.2 });

    // Side pannier vertical cylinders (左右兩側直立鋼瓶)
    [-0.32, 0.32].forEach((cx, idx) => {
      const cyl = new THREE.Group();
      cyl.name = `sideCylinder_${idx}`;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.62, 12), cylMat);
      body.position.y = 0.31;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), cylMat);
      cap.position.y = 0.62;
      const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.06, 8), valveMat);
      valve.position.y = 0.72;
      cyl.add(body, cap, valve);
      cyl.position.set(cx, 0.58, -0.75);
      group.add(cyl);
    });

    // Top rack horizontal cylinders (上方橫躺雙鋼瓶)
    [-0.14, 0.14].forEach((cx, idx) => {
      const cyl = new THREE.Group();
      cyl.name = `topCylinder_${idx}`;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.65, 12), cylMat);
      body.rotation.x = Math.PI / 2;
      const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.06, 8), valveMat);
      valve.position.z = 0.38;
      valve.rotation.x = Math.PI / 2;
      cyl.add(body, valve);
      cyl.position.set(cx, 0.95, -0.85);
      group.add(cyl);
    });

    // White LPG Gas Vapor Hissing Emitter (瓦斯外洩白色煙霧)
    const vaporGeo = new THREE.SphereGeometry(0.25, 8, 8);
    const vaporMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0 });
    const vapor = new THREE.Mesh(vaporGeo, vaporMat);
    vapor.name = 'gasVaporEmitter';
    vapor.position.set(0, 1.05, -0.6);
    group.add(vapor);

    // Gas Master Uncle NPC (載瓦斯資深阿伯)
    const uncle = new THREE.Group();
    uncle.name = 'gasUncle';
    uncle.position.set(0, 0.78, -0.15);

    const uBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.45, 0.26), new THREE.MeshStandardMaterial({ color: 0x1565c0 }));
    uBody.position.y = 0.32;
    // White sweat towel around neck (做工白毛巾)
    const towel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 12), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    towel.rotation.x = Math.PI / 2;
    towel.position.y = 0.54;
    // Head with white half-helmet
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), this.materials.skin);
    head.position.y = 0.66;
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    helmet.position.y = 0.68;
    uncle.add(uBody, towel, head, helmet);
    group.add(uncle);

    return group;
  }

  // 35. Taiwanese 24H Arcade Claw Machine Kiosk (24小時無人選物販賣機 / 夾娃娃機)
  createClawMachineKiosk() {
    const group = new THREE.Group();
    group.name = 'clawMachineKiosk';
    group.userData = { type: 'clawMachine', played: false };

    // Outer Cabinet (Vibrant Cyan Polyethylene & Steel)
    const cabMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, roughness: 0.3, metalness: 0.2 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 1.1), cabMat);
    base.position.set(0, 0.35, 0);
    group.add(base);

    // Marquee Canopy Top (發光招牌頂棚)
    const topTex = this.createTextTexture('★ 保證夾中 ★', '#ffd600', '#d50000', 32, '100% 夾娃娃');
    const topMarquee = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.35, 1.1),
      new THREE.MeshStandardMaterial({ map: topTex, emissive: 0xffd600, emissiveIntensity: 0.6 })
    );
    topMarquee.name = 'clawMarquee';
    topMarquee.position.set(0, 2.15, 0);
    group.add(topMarquee);

    // Transparent Glass Showcase (透明壓克力展示箱)
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xe0f7fa,
      transparent: true,
      opacity: 0.45,
      roughness: 0.05
    });
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.1, 1.06), glassMat);
    glass.position.set(0, 1.42, 0);
    group.add(glass);

    // Interior Plushie Prize Pile (絨毛娃娃與黃金鏟子獎品堆)
    const plushMat1 = new THREE.MeshStandardMaterial({ color: 0xff4081, roughness: 0.6 });
    const plushMat2 = new THREE.MeshStandardMaterial({ color: 0xffd600, roughness: 0.6 });
    for (let p = 0; p < 8; p++) {
      const plush = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), p % 2 === 0 ? plushMat1 : plushMat2);
      plush.position.set((Math.random() - 0.5) * 0.75, 0.8 + Math.random() * 0.12, (Math.random() - 0.5) * 0.65);
      group.add(plush);
    }

    // Mechanical Gantry & Suspended 3-Prong Claw (金屬天車與機械三爪)
    const clawGroup = new THREE.Group();
    clawGroup.name = 'clawGrabber';
    clawGroup.position.set(0, 1.75, 0);
    const gantry = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.2), this.materials.chrome);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.35, 6), this.materials.blackPlastic);
    cable.position.y = -0.175;
    const clawHead = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), this.materials.chrome);
    clawHead.position.y = -0.35;
    clawGroup.add(gantry, cable, clawHead);
    group.add(clawGroup);

    // Front Control Console (搖桿與10元投幣孔)
    const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.25), new THREE.MeshStandardMaterial({ color: 0x263238 }));
    consoleBox.position.set(0, 0.78, 0.6);
    // Red joystick ball
    const stick = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), new THREE.MeshStandardMaterial({ color: 0xff1744 }));
    stick.position.set(-0.25, 0.92, 0.6);
    // Yellow push button
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 10), new THREE.MeshStandardMaterial({ color: 0xffea00 }));
    btn.position.set(0.25, 0.88, 0.6);
    group.add(consoleBox, stick, btn);

    return group;
  }

  // 36. Curbside Rainwater Puddle & Splash Ripples (暴雨路面積水水窪與水花漣漪)
  createRainPuddle(radiusX = 1.8, radiusZ = 2.4) {
    const group = new THREE.Group();
    group.name = 'rainPuddle';
    group.userData = { type: 'puddle', ripplePhase: 0 };

    // Glossy Reflective Water Surface
    const waterGeo = new THREE.CircleGeometry(1.0, 24);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x102027,
      roughness: 0.08,
      metalness: 0.85,
      transparent: true,
      opacity: 0.82
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.scale.set(radiusX, 1.0, radiusZ);
    waterMesh.position.y = 0.015;
    waterMesh.name = 'puddleSurface';
    group.add(waterMesh);

    // Expanding Wave Ripples (擴散水花漣漪環)
    const ripples = [];
    for (let r = 0; r < 3; r++) {
      const ringGeo = new THREE.RingGeometry(0.2, 0.28, 20);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x81d4fa,
        transparent: true,
        opacity: 0.5,
        depthWrite: false
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set((r - 1) * 0.45, 0.02, (r % 2 === 0 ? 0.3 : -0.3));
      ring.userData = { scale: 0.5 + r * 0.5, maxScale: 2.2, speed: 1.2 + r * 0.3 };
      group.add(ring);
      ripples.push(ring);
    }
    group.userData.ripples = ripples;

    return group;
  }

  // 37. Double Yellow Line Reflective Pavement Markers (雙黃線貓眼石反光標記群)
  createCatsEyesStrip(count = 8, spacing = 2.5) {
    const group = new THREE.Group();
    group.name = 'catsEyesStrip';
    group.userData = { type: 'catsEyes', count, spacing };

    const studGeo = new THREE.BoxGeometry(0.12, 0.025, 0.12);
    const studMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, metalness: 0.9, roughness: 0.2 });
    const lensMat = new THREE.MeshStandardMaterial({ color: 0xffd600, emissive: 0xffab00, emissiveIntensity: 1.8 });

    for (let i = 0; i < count; i++) {
      const studGroup = new THREE.Group();
      const base = new THREE.Mesh(studGeo, studMat);
      base.position.y = 0.015;

      const lensF = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.02), lensMat);
      lensF.position.set(0, 0.02, 0.05);
      const lensB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.02), lensMat);
      lensB.position.set(0, 0.02, -0.05);

      studGroup.add(base, lensF, lensB);
      studGroup.position.set(0, 0, (i - (count - 1) / 2) * spacing);
      group.add(studGroup);
    }

    return group;
  }

  // 38. Retro Taiwanese Shaved Ice Stall (古早味黑糖剉冰老攤車)
  createShavedIceStall() {
    const group = new THREE.Group();
    group.name = 'shavedIceStall';
    group.userData = { type: 'shavedIce', iceServed: false };

    // Wooden Pushcart Base
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.8 });
    const cart = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.82, 1.1), woodMat);
    cart.position.set(0, 0.45, 0);
    group.add(cart);

    // Spoke Wagon Wheels
    [-0.72, 0.72].forEach(wx => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 12), this.materials.tireRubber);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.25, 0);
      group.add(wheel);
    });

    // Hanging Wooden Sign: "古早味黑糖剉冰"
    const signTex = this.createTextTexture('黑糖剉冰', '#d50000', '#ffd600', 32, '手工芋圓 仙草');
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 0.04), new THREE.MeshStandardMaterial({ map: signTex }));
    sign.position.set(0, 1.15, 0.56);
    group.add(sign);

    // Cast-Iron Hand-Crank Ice Shaver with Handwheel (復古手搖鑄鐵剉冰機)
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x00796b, metalness: 0.85, roughness: 0.25 });
    const shaverFrame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 0.28), ironMat);
    shaverFrame.position.set(-0.35, 1.12, 0);
    group.add(shaverFrame);

    // Side Handwheel (旋轉手輪)
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 16), ironMat);
    wheel.name = 'shavedIceWheel';
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(-0.52, 1.25, 0);
    group.add(wheel);

    // Clear Cylindrical Ice Block (透明大冰塊)
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0xe0f7fa,
      transparent: true,
      opacity: 0.6,
      roughness: 0.1
    });
    const iceBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 12), iceMat);
    iceBlock.position.set(-0.35, 1.05, 0);
    group.add(iceBlock);

    // Toppings Glass Case (玻璃配料櫃: 紅豆、芋圓、珍珠、仙草)
    const glassCase = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.28, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, roughness: 0.1 })
    );
    glassCase.position.set(0.35, 1.0, 0);
    group.add(glassCase);

    const bobaMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.2 });
    const taroMat = new THREE.MeshStandardMaterial({ color: 0xffb74d, roughness: 0.4 });
    const bowl1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.08, 10), bobaMat);
    bowl1.position.set(0.22, 0.96, 0);
    const bowl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.08, 10), taroMat);
    bowl2.position.set(0.46, 0.96, 0);
    group.add(bowl1, bowl2);

    return group;
  }

  // 39. Yangmingshan Lengshuikeng Viewing Pavilion & Geothermal Sulfur Steam Vent (陽明山冷水坑雙層木石觀景涼亭與硫磺地熱溫泉水池)
  createYangmingHotSpringPavilion() {
    const group = new THREE.Group();
    group.name = 'yangmingHotSpringPavilion';

    // Stone Terrace Platform (高山花崗岩觀景基台)
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.7 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x334d40, roughness: 0.5 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xffb300, metalness: 0.8, roughness: 0.25 });

    const platform = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.45, 8.5), stoneMat);
    platform.position.y = 0.225;
    group.add(platform);

    // 4 Corner Pillars + 2 Middle Pillars (深棕色原木立柱)
    const pillarPositions = [
      [-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4],
      [0, -3.4], [0, 3.4]
    ];
    pillarPositions.forEach(([px, pz]) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.6, 12), woodMat);
      col.position.set(px, 2.025, pz);
      group.add(col);
    });

    // Traditional Pavilion Tiered Hipped Roof with Flying Eaves (歇山四角飛簷仿古屋頂)
    const roof1 = new THREE.Mesh(new THREE.ConeGeometry(5.8, 1.8, 4), roofMat);
    roof1.rotateY(Math.PI / 4);
    roof1.position.set(0, 4.3, 0);
    group.add(roof1);

    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.2, 4), roofMat);
    roof2.rotateY(Math.PI / 4);
    roof2.position.set(0, 5.2, 0);
    group.add(roof2);

    // Brass Mountain Viewing Telescope on Swivel Tripod (高山雙筒全景望遠鏡)
    const telescopeGroup = new THREE.Group();
    telescopeGroup.name = 'mountainTelescope';
    telescopeGroup.position.set(0, 0.45, 3.6);
    const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 1.1, 8), brassMat);
    tripod.position.y = 0.55;
    const scopes = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, 0.65), brassMat);
    scopes.position.set(0, 1.15, 0);
    scopes.rotation.x = -0.15;
    telescopeGroup.add(tripod, scopes);
    group.add(telescopeGroup);

    // Trail Map Wooden Signboard (冷水坑步道全區導覽牌)
    const mapTex = this.createTextTexture('陽明山國家公園', '#2e7d32', '#ffffff', 32, '冷水坑・七星山 標高 740m');
    const mapSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.3, 0.1),
      new THREE.MeshStandardMaterial({ map: mapTex })
    );
    mapSign.position.set(-3.2, 1.6, 0);
    mapSign.rotation.y = Math.PI / 2;
    group.add(mapSign);

    // Geothermal Hot Spring Pool & Sulfur Fumarole Vent (天然硫磺溫泉湯池與噴氣孔)
    const hotSpringGroup = new THREE.Group();
    hotSpringGroup.name = 'geothermalHotSpring';
    hotSpringGroup.position.set(6.5, 0, 0);

    // Outer stone rim
    const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.9, 0.5, 20), stoneMat);
    poolRim.position.y = 0.25;
    // Turquoise mineral hot spring water
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x26c6da,
      roughness: 0.05,
      metalness: 0.35,
      transparent: true,
      opacity: 0.85
    });
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.55, 0.42, 20), waterMat);
    poolWater.position.y = 0.26;
    hotSpringGroup.add(poolRim, poolWater);

    // Yellow Sulfur mineral rock clusters (金黃硫磺沉積岩石)
    const sulfurMat = new THREE.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.95 });
    for (let s = 0; s < 5; s++) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 + (s % 3) * 0.15, 0), sulfurMat);
      const angle = (s / 5) * Math.PI * 2;
      rock.position.set(Math.cos(angle) * 2.3, 0.35, Math.sin(angle) * 2.3);
      hotSpringGroup.add(rock);
    }

    // Animated Translucent White Thermal Steam Puffs (地熱裊裊白煙)
    const steamPuffs = [];
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xf5f5f5,
      transparent: true,
      opacity: 0.4,
      depthWrite: false
    });
    for (let p = 0; p < 4; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.55 + p * 0.2, 10, 8), steamMat);
      puff.position.set((p % 2 === 0 ? 0.3 : -0.3), 0.8 + p * 0.7, (p % 3 === 0 ? 0.25 : -0.25));
      puff.userData = { speed: 0.8 + p * 0.2, maxHeight: 3.8, baseHeight: 0.6 };
      hotSpringGroup.add(puff);
      steamPuffs.push(puff);
    }
    hotSpringGroup.userData.steamPuffs = steamPuffs;
    group.add(hotSpringGroup);

    // Taiwanese Mountain Cherry Blossom Tree (緋寒櫻)
    const sakura = new THREE.Group();
    sakura.name = 'sakuraTree';
    sakura.position.set(-6.5, 0, -2.5);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 3.2, 8), woodMat);
    trunk.position.y = 1.6;
    sakura.add(trunk);

    const pinkMat1 = new THREE.MeshStandardMaterial({ color: 0xff80ab, roughness: 0.8 });
    const pinkMat2 = new THREE.MeshStandardMaterial({ color: 0xf48fb1, roughness: 0.8 });
    for (let k = 0; k < 6; k++) {
      const blossom = new THREE.Mesh(new THREE.SphereGeometry(1.0 + (k % 2) * 0.3, 8, 8), k % 2 === 0 ? pinkMat1 : pinkMat2);
      const theta = (k / 6) * Math.PI * 2;
      blossom.position.set(Math.cos(theta) * 0.9, 2.8 + (k % 3) * 0.5, Math.sin(theta) * 0.9);
      sakura.add(blossom);
    }
    group.add(sakura);

    return group;
  }

  // 40. Taipei 101 Skyscraper Pagoda Silhouette & Elevated Xinyi Skybridge (信義都會101摩天大樓基座與威秀空中天橋)
  createTaipei101Skybridge() {
    const group = new THREE.Group();
    group.name = 'taipei101Skybridge';

    // 101 Tower Facade Materials
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x00b0ff,
      roughness: 0.1,
      metalness: 0.85,
      transparent: true,
      opacity: 0.9
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.7, roughness: 0.3 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x37474f, metalness: 0.6, roughness: 0.4 });

    // 101 Tower Base & Pagoda Modules (8-Tier Bamboo Rhythm)
    const towerGroup = new THREE.Group();
    towerGroup.name = 'taipei101Tower';
    towerGroup.position.set(14.0, 0, 0);

    // Podium Base
    const podium = new THREE.Mesh(new THREE.BoxGeometry(9.0, 4.0, 9.0), steelMat);
    podium.position.y = 2.0;
    towerGroup.add(podium);

    // 6 Inverted Trapezoid Pagoda Segments (節節高升竹節盒型)
    for (let t = 0; t < 6; t++) {
      const topR = 4.2 - t * 0.22;
      const botR = 3.6 - t * 0.22;
      const tier = new THREE.Mesh(new THREE.CylinderGeometry(topR, botR, 2.6, 4), glassMat);
      tier.rotateY(Math.PI / 4);
      tier.position.y = 4.0 + 1.3 + t * 2.5;
      towerGroup.add(tier);

      // Gold Ruyi ornamental motif on tier corner
      const ruyi = new THREE.Mesh(new THREE.TorusGeometry(topR * 0.95, 0.12, 6, 8), goldMat);
      ruyi.rotateX(Math.PI / 2);
      ruyi.position.y = 4.0 + 2.5 + t * 2.5;
      towerGroup.add(ruyi);
    }

    // Top Communication Spire & Warning Beacon
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.45, 6.0, 8), steelMat);
    spire.position.y = 22.0;
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 2.5 })
    );
    beacon.name = 'strobeLight';
    beacon.position.y = 25.0;
    towerGroup.add(spire, beacon);
    group.add(towerGroup);

    // Elevated Xinyi Glass Skybridge spanning over the boulevard (信義威秀空橋)
    const bridgeGroup = new THREE.Group();
    bridgeGroup.name = 'xinyiSkywalk';

    // Supporting Concrete & Steel Pillars (X = ±9.2m)
    [-9.2, 9.2].forEach(px => {
      const pCol = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 7.5, 12), steelMat);
      pCol.position.set(px, 3.75, 0);
      bridgeGroup.add(pCol);
    });

    // Bridge Walkway Deck (Elevation Y = 7.5m, clearing scooter height easily)
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x455a64, roughness: 0.6 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.5, 4.2), deckMat);
    deck.position.y = 7.5;
    bridgeGroup.add(deck);

    // Tinted Glass Railings & Space Truss Canopy
    const bridgeGlassMat = new THREE.MeshStandardMaterial({
      color: 0x80deea,
      transparent: true,
      opacity: 0.6,
      roughness: 0.05
    });
    [-2.0, 2.0].forEach(pz => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(19.0, 1.4, 0.08), bridgeGlassMat);
      rail.position.set(0, 8.4, pz);
      bridgeGroup.add(rail);
    });

    const roofTruss = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.25, 4.4), steelMat);
    roofTruss.position.set(0, 9.3, 0);
    bridgeGroup.add(roofTruss);

    // Illuminated Neon Signboards on bridge facade
    const bridgeTex = this.createTextTexture('XINYI SKYWALK', '#1a237e', '#00e5ff', 32, '信義商圈・都會空中走廊');
    const signF = new THREE.Mesh(new THREE.BoxGeometry(7.5, 1.2, 0.1), new THREE.MeshStandardMaterial({ map: bridgeTex }));
    signF.position.set(0, 8.4, 2.15);
    const signB = new THREE.Mesh(new THREE.BoxGeometry(7.5, 1.2, 0.1), new THREE.MeshStandardMaterial({ map: bridgeTex }));
    signB.position.set(0, 8.4, -2.15);
    signB.rotation.y = Math.PI;
    bridgeGroup.add(signF, signB);
    group.add(bridgeGroup);

    // Gogoro-style Smart Battery Swapping Station (智慧電池交換站)
    const swapStation = new THREE.Group();
    swapStation.name = 'batterySwapStation';
    swapStation.position.set(-6.5, 0, 3.5);

    const kioskMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.3 });
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.2, 0.7), kioskMat);
    kiosk.position.y = 1.1;
    swapStation.add(kiosk);

    // 24 Glowing Hexagonal Green Battery Slots (4 rows of 6)
    const greenMat = new THREE.MeshStandardMaterial({
      color: 0x00e676,
      emissive: 0x00e676,
      emissiveIntensity: 1.8,
      roughness: 0.2
    });
    const slots = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        const slot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 6), greenMat);
        slot.rotation.x = Math.PI / 2;
        slot.position.set(-0.62 + c * 0.25, 0.45 + r * 0.28, 0.36);
        swapStation.add(slot);
        slots.push(slot);
      }
    }
    swapStation.userData.batterySlots = slots;

    // Station Header Sign
    const swapTex = this.createTextTexture('GOGORO NETWORK', '#00c853', '#ffffff', 32, '智慧換電・6秒滿電出發');
    const swapSign = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 0.05), new THREE.MeshStandardMaterial({ map: swapTex }));
    swapSign.position.set(0, 1.95, 0.36);
    swapStation.add(swapSign);
    group.add(swapStation);

    return group;
  }

  // 41. Dadaocheng Wharf Cargo Container Market & Ferry Boat Pier (大稻埕碼頭貨櫃市集與水岸棧橋渡輪)
  createDadaochengWharfMarket() {
    const group = new THREE.Group();
    group.name = 'dadaochengWharfMarket';

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.5 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.8 });
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x1565c0, roughness: 0.1, metalness: 0.7 });

    // 4 Stacked Colorful Shipping Cargo Containers (海運彩繪貨櫃: 藍、黃、橙、綠)
    const containerColors = [0x0277bd, 0xfbc02d, 0xd84315, 0x00897b];
    const containerConfigs = [
      { x: 0, y: 1.3, z: 0, rot: 0, color: containerColors[0] },
      { x: 0, y: 1.3, z: 4.8, rot: 0, color: containerColors[1] },
      { x: 0.4, y: 3.9, z: 2.4, rot: 0, color: containerColors[2] },
      { x: -5.2, y: 1.3, z: 2.4, rot: Math.PI / 2, color: containerColors[3] }
    ];

    containerConfigs.forEach(cfg => {
      const cMat = new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.4, metalness: 0.2 });
      const cBox = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.6, 6.2), cMat);
      cBox.position.set(cfg.x, cfg.y, cfg.z);
      cBox.rotation.y = cfg.rot;

      // Corrugated slats on sides
      for (let s = -2.5; s <= 2.5; s += 0.5) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.3, 0.18), steelMat);
        slat.position.set(1.51, 0, s);
        cBox.add(slat);
      }
      group.add(cBox);
    });

    // Rooftop Bistro Patio on top of container 3
    const patioDeck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.15, 6.4), woodMat);
    patioDeck.position.set(0.4, 5.25, 2.4);
    group.add(patioDeck);

    // Parasol & Bistro Table
    const parasolMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
    const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.6, 8), parasolMat);
    umbrella.position.set(0.4, 7.2, 2.4);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 8), steelMat);
    pole.position.set(0.4, 6.2, 2.4);
    group.add(umbrella, pole);

    // Festoon Fairy String Lights (暖黃夜間氣氛串燈)
    const festoonLights = [];
    const lightMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0xffb300, emissiveIntensity: 1.8 });
    for (let f = 0; f < 8; f++) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), lightMat);
      bulb.position.set(-2.0 + f * 0.6, 5.8 + Math.sin(f * 0.6) * 0.25, 5.6);
      group.add(bulb);
      festoonLights.push(bulb);
    }
    group.userData.festoonLights = festoonLights;

    // Market Signboard: "PIER 5 大稻埕碼頭 貨櫃市集"
    const pierTex = this.createTextTexture('PIER 5 大稻埕碼頭', '#01579b', '#ffd600', 32, '貨櫃啤酒・夕照水岸市集');
    const pierSign = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 0.1), new THREE.MeshStandardMaterial({ map: pierTex }));
    pierSign.position.set(1.6, 4.2, 5.6);
    group.add(pierSign);

    // Wooden Waterfront Pier Boardwalk extending toward the river (碼頭浮動棧道木平台)
    const pierBoardwalk = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.35, 18.0), woodMat);
    pierBoardwalk.position.set(-9.5, 0.18, 2.4);
    group.add(pierBoardwalk);

    // Mooring Bollards on the pier edge
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0x212121, metalness: 0.8 });
    [-5.0, 0, 5.0].forEach(bz => {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.55, 10), bollardMat);
      bollard.position.set(-12.8, 0.45, 2.4 + bz);
      group.add(bollard);
    });

    // Docked Dadaocheng Blue Highway Ferry Boat (藍色公路客輪/渡輪)
    const ferryGroup = new THREE.Group();
    ferryGroup.name = 'dadaochengFerry';
    ferryGroup.position.set(-18.5, 0, 2.4);

    // Hull (Streamlined Navy Blue & White)
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x0d47a1, roughness: 0.4 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.6, 14.0), hullMat);
    hull.position.y = 0.8;
    ferryGroup.add(hull);

    // Cabin Deck (White with Panoramic Tinted Windows)
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.3 });
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.4, 10.5), cabinMat);
    cabin.position.y = 2.2;
    ferryGroup.add(cabin);

    // Rotating Marine Radar Antenna (旋轉航海雷達天線)
    const radarGroup = new THREE.Group();
    radarGroup.name = 'ferryRadar';
    radarGroup.position.set(0, 3.2, 2.5);
    const radarDome = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.12, 12), steelMat);
    const radarArm = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.12), steelMat);
    radarArm.position.y = 0.12;
    radarGroup.add(radarDome, radarArm);
    ferryGroup.add(radarGroup);

    // Twin Exhaust Smokestacks
    [-0.8, 0.8].forEach(sx => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.0, 8), steelMat);
      pipe.position.set(sx, 3.3, -2.5);
      ferryGroup.add(pipe);
    });

    group.add(ferryGroup);

    // Extreme Waterfront Stunt Jump Ramp (碼頭極限飛車跳台)
    const rampGroup = new THREE.Group();
    rampGroup.name = 'wharfJumpRamp';
    rampGroup.position.set(-6.5, 0, -5.5);

    const rampMat = new THREE.MeshStandardMaterial({ color: 0xd84315, roughness: 0.6 });
    const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.8, 4.6), rampMat);
    rampMesh.rotation.x = -0.16; // 9 degree incline
    rampMesh.position.set(0, 0.4, 0);
    rampGroup.add(rampMesh);

    // Yellow Caution Chevrons on Ramp Face
    const rampSignTex = this.createTextTexture('▲ 碼頭飛車 ▲', '#ffd600', '#d50000', 32, '極限飛躍跳台');
    const rampSign = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 0.05), new THREE.MeshStandardMaterial({ map: rampSignTex }));
    rampSign.position.set(0, 0.4, 2.3);
    rampGroup.add(rampSign);

    group.add(rampGroup);

    return group;
  }

  // 42. Songshan Ciyou Temple Grand Palace Architecture & Celestial Incense Cauldron (松山慈祐宮媽祖大廟三川殿與天公青銅香爐)
  createCiyouTemplePalace() {
    const group = new THREE.Group();
    group.name = 'ciyouTemplePalace';

    // Imperial Palace Color Palette
    const redMat = new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.35 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffb300, roughness: 0.25, metalness: 0.4 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.8 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.4, metalness: 0.65 });

    // Elevated Granite Terrace Platform (三川殿高台基座)
    const platform = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.65, 12.0), stoneMat);
    platform.position.y = 0.325;
    group.add(platform);

    // Front Marble Steps (登廟玉階)
    const steps = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 2.5), stoneMat);
    steps.position.set(0, 0.175, 6.8);
    group.add(steps);

    // 6 Front Columns: 4 Red Lacquer Columns + 2 Central Carved Dragon Columns (青石蟠龍柱)
    const colX = [-6.2, -3.8, -1.4, 1.4, 3.8, 6.2];
    colX.forEach(cx => {
      const isDragon = Math.abs(cx) < 2.0;
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.34, 5.2, 12),
        isDragon ? stoneMat : redMat
      );
      col.position.set(cx, 3.1, 5.0);

      if (isDragon) {
        // Spiral carved dragon relief band (盤龍浮雕圈)
        for (let d = 0; d < 4; d++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 6, 12), goldMat);
          ring.rotation.x = Math.PI / 2 + 0.25;
          ring.position.y = -1.5 + d * 0.9;
          col.add(ring);
        }
      }
      group.add(col);
    });

    // Double-Eave Hip-and-Gable Roof with Flying Eaves (歇山重檐黃金琉璃瓦燕尾飛簷)
    // Lower Eave (下檐)
    const lowerRoof = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.55, 13.2), goldMat);
    lowerRoof.position.set(0, 5.8, 0);
    group.add(lowerRoof);

    // Upper Eave with Sweeping Flying Swallow-Tail Finials (上檐燕尾金脊)
    const upperRoof = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.65, 10.5), goldMat);
    upperRoof.position.set(0, 7.2, 0);
    group.add(upperRoof);

    // Ridge Crest: Double Dragons Flanking the Flaming Pearl (雙龍搶珠屋脊)
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.35, 0.4), redMat);
    ridge.position.set(0, 7.8, 0);
    const pearl = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff5252, emissiveIntensity: 1.8 })
    );
    pearl.position.set(0, 8.2, 0);
    group.add(ridge, pearl);

    // Gilded Temple Plaque ("松山慈祐宮 湄洲天上聖母")
    const templeTex = this.createTextTexture('松山慈祐宮', '#b71c1c', '#ffd600', 32, '湄洲天上聖母・護國佑民');
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.35, 0.12), new THREE.MeshStandardMaterial({ map: templeTex }));
    plaque.position.set(0, 4.8, 5.2);
    group.add(plaque);

    // Grand Bronze Celestial Incense Cauldron (天公三足雙耳青銅大香爐)
    const cauldronGroup = new THREE.Group();
    cauldronGroup.name = 'celestialIncenseCauldron';
    cauldronGroup.position.set(0, 0.65, 8.5);

    // Tripod bronze cauldron
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 0.85, 16), bronzeMat);
    bowl.position.y = 0.65;
    // Incense Ember Bed (紅熱香灰)
    const emberMat = new THREE.MeshStandardMaterial({ color: 0xff3d00, emissive: 0xff6e40, emissiveIntensity: 1.2 });
    const embers = new THREE.Mesh(new THREE.CircleGeometry(0.85, 16), emberMat);
    embers.rotateX(-Math.PI / 2);
    embers.position.y = 1.05;
    cauldronGroup.add(bowl, embers);

    // 2 Curved Dragon Ear Handles (雙龍耳)
    [-1.05, 1.05].forEach(hx => {
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 6, 12), bronzeMat);
      handle.position.set(hx, 0.75, 0);
      cauldronGroup.add(handle);
    });

    // 3 Tripod Legs
    [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].forEach(angle => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.55, 8), bronzeMat);
      leg.position.set(Math.cos(angle) * 0.55, 0.25, Math.sin(angle) * 0.55);
      cauldronGroup.add(leg);
    });

    // Animated Rising Incense Smoke Puffs (裊裊白煙香火)
    const smokePuffs = [];
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0xeeeeee, transparent: true, opacity: 0.35, depthWrite: false });
    for (let sm = 0; sm < 3; sm++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.25 + sm * 0.12, 8, 8), smokeMat);
      puff.position.set((sm % 2 === 0 ? 0.1 : -0.1), 1.25 + sm * 0.45, 0);
      puff.userData = { speed: 0.6 + sm * 0.2, maxHeight: 2.8, baseHeight: 1.1 };
      cauldronGroup.add(puff);
      smokePuffs.push(puff);
    }
    cauldronGroup.userData.smokePuffs = smokePuffs;
    group.add(cauldronGroup);

    // Raohe Street Night Market Grand Welcoming Pailou Arch (饒河街夜市牌樓)
    const pailouGroup = new THREE.Group();
    pailouGroup.name = 'raohePailou';
    pailouGroup.position.set(0, 0, -8.5);

    // 2 Tall Ceremonial Gate Columns
    [-6.5, 6.5].forEach(px => {
      const pCol = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 6.8, 12), redMat);
      pCol.position.set(px, 3.4, 0);
      pailouGroup.add(pCol);
    });

    // Crossbeam & Golden Tiled Arch Roof
    const pBeam = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.75, 1.2), redMat);
    pBeam.position.set(0, 6.5, 0);
    const pRoof = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.45, 2.2), goldMat);
    pRoof.position.set(0, 7.1, 0);
    pailouGroup.add(pBeam, pRoof);

    // Dazzling Neon Calligraphy Sign ("饒河街觀光夜市 RAOHE NIGHT MARKET")
    const raoheTex = this.createTextTexture('饒河街觀光夜市', '#d50000', '#ffd600', 34, 'RAOHE NIGHT MARKET 祈安賜福');
    const raoheSign = new THREE.Mesh(new THREE.BoxGeometry(7.5, 1.35, 0.12), new THREE.MeshStandardMaterial({ map: raoheTex }));
    raoheSign.position.set(0, 5.8, 0.65);
    pailouGroup.add(raoheSign);

    group.add(pailouGroup);

    return group;
  }

  // 43. Taipei Traffic Police Tow Truck & Towed Scooter (交通大隊黃黑違規拖吊車與拖行機車)
  createTowTruckVehicle() {
    const truck = new THREE.Group();
    truck.name = 'towTruck';
    truck.userData = { type: 'towTruck' };

    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffd600, roughness: 0.35 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x37474f, metalness: 0.7, roughness: 0.3 });
    const chromeMat = this.materials.chrome;

    // Heavy-duty Truck Cab
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.0, 2.4), yellowMat);
    cab.position.set(0, 1.4, 2.0);
    cab.castShadow = true;
    truck.add(cab);

    // Windshield & Side Windows
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.9, 0.05), this.materials.alphardGlass);
    glass.position.set(0, 1.65, 3.22);
    truck.add(glass);

    // Dual Roof Emergency Strobe Light Bar (Amber & Blue)
    const strobeBar = new THREE.Group();
    strobeBar.name = 'towStrobeBar';
    strobeBar.position.set(0, 2.5, 2.0);

    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.28), steelMat);
    const strobeL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xffab00, emissive: 0xff8f00, emissiveIntensity: 2.2 })
    );
    strobeL.name = 'towStrobeL';
    strobeL.position.set(-0.6, 0.12, 0);

    const strobeR = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00b0ff, emissiveIntensity: 2.2 })
    );
    strobeR.name = 'towStrobeR';
    strobeR.position.set(0.6, 0.12, 0);

    strobeBar.add(barBase, strobeL, strobeR);
    truck.add(strobeBar);

    // Door Signage: "台北市交通大隊 違規拖吊"
    const doorTex = this.createTextTexture('交通大隊', '#ffd600', '#d50000', 32, '違規車輛拖吊');
    [-1.16, 1.16].forEach(dx => {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshStandardMaterial({ map: doorTex }));
      sign.position.set(dx, 1.35, 1.9);
      sign.rotation.y = dx > 0 ? Math.PI / 2 : -Math.PI / 2;
      truck.add(sign);
    });

    // Rear Steel Flatbed & A-Frame Crane Gantry
    const flatbed = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.35, 4.0), steelMat);
    flatbed.position.set(0, 0.58, -1.2);
    truck.add(flatbed);

    // Crane A-Frame
    [-0.9, 0.9].forEach(gx => {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), steelMat);
      mast.position.set(gx, 1.6, -0.6);
      mast.rotation.x = -0.35;
      truck.add(mast);
    });
    const boom = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.16), steelMat);
    boom.position.set(0, 2.45, -1.05);
    truck.add(boom);

    // Rear Wheel Lift Cradle & Chalk Markings ("違規停放 罰款$1800")
    const cradle = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.15, 0.8), steelMat);
    cradle.position.set(0, 0.35, -3.4);
    truck.add(cradle);

    // Towed Scooter (倒楣違停機車)
    const towedScooter = new THREE.Group();
    towedScooter.name = 'towedScooter';
    towedScooter.position.set(0, 0.45, -3.5);
    towedScooter.rotation.x = -0.42; // Tilted upward with front wheel strapped into cradle

    const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 1.4), new THREE.MeshStandardMaterial({ color: 0x880e4f, roughness: 0.5 }));
    sBody.position.y = 0.35;
    const sWheelF = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.09, 12), this.materials.tireRubber);
    sWheelF.rotation.z = Math.PI / 2;
    sWheelF.position.set(0, 0.18, 0.65);
    const sWheelR = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.09, 12), this.materials.tireRubber);
    sWheelR.rotation.z = Math.PI / 2;
    sWheelR.position.set(0, 0.18, -0.65);
    towedScooter.add(sBody, sWheelF, sWheelR);
    truck.add(towedScooter);

    // 6 Truck Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const wZList = [2.2, -0.5, -2.1];
    wZList.forEach(wz => {
      [-1.15, 1.15].forEach(wx => {
        const wh = new THREE.Mesh(wheelGeo, this.materials.tireRubber);
        wh.position.set(wx, 0.42, wz);
        truck.add(wh);
      });
    });

    return truck;
  }

  // 44. Roadside Construction Zone with Mechanical Flagger Mannequin & Cones (道路施工電動揮旗假人與連續三角錐繞錐陣)
  createConstructionZone() {
    const group = new THREE.Group();
    group.name = 'constructionZone';
    group.userData = { type: 'construction', cones: [] };

    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xff6d00, roughness: 0.4 });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.2, metalness: 0.6 });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.8 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.4 });

    // 1. Mechanical Flagger Mannequin (電動揮旗假人機)
    const dummy = new THREE.Group();
    dummy.name = 'flaggerDummy';
    dummy.position.set(0, 0, 0);

    // Tripod Base
    const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.28, 0.75, 6), blackMat);
    tripod.position.y = 0.375;
    dummy.add(tripod);

    // Torso with Orange High-Vis Vest & Reflective Cross Straps
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.24), orangeMat);
    torso.position.y = 1.05;
    const vestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.26), silverMat);
    vestStripe.position.y = 1.05;
    dummy.add(torso, vestStripe);

    // Head with Construction Hardhat
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), this.materials.skin);
    head.position.y = 1.45;
    const hardhat = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), yellowMat);
    hardhat.position.y = 1.47;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 16), yellowMat);
    rim.position.y = 1.46;
    dummy.add(head, hardhat, rim);

    // Articulated Right Arm waving Red Caution Flag (旋轉揮旗手臂)
    const flagArm = new THREE.Group();
    flagArm.name = 'flaggerArm';
    flagArm.position.set(0.24, 1.25, 0);

    const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 8), orangeMat);
    armMesh.position.y = -0.2;
    const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.85, 6), silverMat);
    flagPole.position.set(0, -0.4, 0.25);
    flagPole.rotation.x = Math.PI / 2;
    const flagCloth = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.35, 0.45), new THREE.MeshStandardMaterial({ color: 0xd50000, roughness: 0.6 }));
    flagCloth.position.set(0, -0.4, 0.48);

    flagArm.add(armMesh, flagPole, flagCloth);
    dummy.add(flagArm);
    group.add(dummy);

    // 2. LED Flashing Arrow Trailer Board (LED 箭頭導引警示板)
    const arrowTrailer = new THREE.Group();
    arrowTrailer.name = 'arrowTrailer';
    arrowTrailer.position.set(0, 0, 3.5);

    const boardMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 0.12), boardMat);
    board.position.y = 1.6;
    arrowTrailer.add(board);

    // Chevron Arrow formed by glowing amber LED modules
    const arrowLeds = [];
    const ledMat = new THREE.MeshStandardMaterial({ color: 0xffab00, emissive: 0xff8f00, emissiveIntensity: 2.5 });
    const arrowOffsets = [
      [-0.4, -0.3], [-0.2, -0.15], [0, 0], [0.2, 0.15], [0.4, 0.3],
      [-0.4, 0.3], [-0.2, 0.15], [0.2, -0.15], [0.4, -0.3]
    ];
    arrowOffsets.forEach(([ax, ay]) => {
      const led = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 8), ledMat);
      led.rotation.x = Math.PI / 2;
      led.position.set(ax, 1.6 + ay, 0.07);
      arrowTrailer.add(led);
      arrowLeds.push(led);
    });
    arrowTrailer.userData.arrowLeds = arrowLeds;
    group.add(arrowTrailer);

    // 3. Row of 6 Slalom Traffic Cones (連續交通三角錐陣)
    const cones = [];
    for (let c = 0; c < 6; c++) {
      const coneGroup = new THREE.Group();
      coneGroup.name = `slalomCone_${c}`;
      // Staggered spacing along Z: 5m to 25m
      const cz = 5.0 + c * 3.8;
      const cx = (c % 2 === 0 ? 0.35 : -0.35);
      coneGroup.position.set(cx, 0, cz);

      // Base
      const cBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, 0.38), blackMat);
      cBase.position.y = 0.018;

      // Orange Cone with reflective white stripe
      const cBody = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.68, 12), orangeMat);
      cBody.position.y = 0.36;
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.16, 12), silverMat);
      stripe.position.y = 0.38;

      coneGroup.add(cBase, cBody, stripe);
      coneGroup.userData = { knocked: false, rotX: 0, rotZ: 0 };
      group.add(coneGroup);
      cones.push(coneGroup);
    }
    group.userData = {
      flaggerArm: flagArm,
      arrowLeds: arrowLeds,
      cones: cones
    };

    return group;
  }

  // 45. Betel Nut Beauty Glass Kiosk & Frozen Water Cooler (雙子星檳榔旗艦透明落地霓虹玻璃屋)
  createBetelNutGlassKiosk() {
    const group = new THREE.Group();
    group.name = 'betelNutKiosk';

    // Platform Base
    const platform = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.25, 3.4),
      new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.2 })
    );
    platform.position.y = 0.125;
    group.add(platform);

    // Transparent Cyan Glass Showcase Walls
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x80deea,
      transparent: true,
      opacity: 0.42,
      roughness: 0.05
    });
    const glass = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 3.2), glassMat);
    glass.position.y = 1.45;
    group.add(glass);

    // Vibrant Hot-Pink & Electric-Cyan Neon Edge Tubes (招牌七彩霓虹燈條)
    const pinkNeon = new THREE.MeshStandardMaterial({ color: 0xff1493, emissive: 0xff007f, emissiveIntensity: 2.2 });
    const cyanNeon = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00b0ff, emissiveIntensity: 2.2 });

    [-2.1, 2.1].forEach(nx => {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 8), pinkNeon);
      tube.position.set(nx, 1.45, 1.6);
      group.add(tube);
    });
    [-1.6, 1.6].forEach(nz => {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 4.2, 8), cyanNeon);
      tube.rotation.z = Math.PI / 2;
      tube.position.set(0, 2.65, nz);
      group.add(tube);
    });

    // Roof Marquee Sign ("雙子星檳榔旗艦店 結冰水")
    const signTex = this.createTextTexture('雙子星檳榔', '#ff1493', '#00e5ff', 32, '特級包葉・結冰水・蠻牛保力達');
    const sign = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.75, 0.08), new THREE.MeshStandardMaterial({ map: signTex }));
    sign.position.set(0, 2.9, 1.65);
    group.add(sign);

    // Rotating Roof Neon Fan Wheel (屋頂旋轉霓虹風車風扇)
    const fanGroup = new THREE.Group();
    fanGroup.name = 'betelNutNeonFan';
    fanGroup.position.set(0, 3.5, 1.65);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), cyanNeon);
    hub.rotation.x = Math.PI / 2;
    fanGroup.add(hub);
    for (let f = 0; f < 4; f++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 0.02), f % 2 === 0 ? pinkNeon : cyanNeon);
      blade.rotation.z = (f * Math.PI) / 2;
      blade.position.set(Math.cos(blade.rotation.z) * 0.35, Math.sin(blade.rotation.z) * 0.35, 0);
      fanGroup.add(blade);
    }
    group.add(fanGroup);

    // Interior Counter with Betel Nut Boxes & Frozen Water Cooler
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 0.65), new THREE.MeshStandardMaterial({ color: 0x37474f }));
    counter.position.set(0, 0.55, 0.8);
    group.add(counter);

    // Frozen Water Cooler (結冰水透明冷藏櫃)
    const cooler = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 1.1, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x0288d1, emissive: 0x01579b, emissiveIntensity: 0.8 })
    );
    cooler.name = 'frozenWaterCooler';
    cooler.position.set(1.1, 0.8, -0.6);
    group.add(cooler);

    return group;
  }

  // 46. Taiwan Night Market Ginger Street Cat (夜市街頭萌橘貓與水果紙箱)
  createStreetCat() {
    const group = new THREE.Group();
    group.name = 'streetCat';
    group.userData = { type: 'streetCat' };

    // Kraft fruit cardboard box
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.26, 0.42), boxMat);
    box.position.y = 0.13;
    group.add(box);

    // Box side stamp: "特級 產地直送"
    const stampTex = this.createTextTexture('特級水果', '#8d6e63', '#d32f2f', 24, '產地直送 嚴選');
    [-0.265, 0.265].forEach(sx => {
      const stamp = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.16), new THREE.MeshStandardMaterial({ map: stampTex }));
      stamp.position.set(sx, 0.13, 0);
      stamp.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(stamp);
    });

    // Cat Group perched on box
    const cat = new THREE.Group();
    cat.name = 'catBody';
    cat.position.set(0, 0.26, 0);

    const gingerMat = new THREE.MeshStandardMaterial({ color: 0xf57c00, roughness: 0.6 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfffde7, roughness: 0.5 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xff80ab, roughness: 0.4 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00c853, emissiveIntensity: 0.4 });

    // Loaf Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.32), gingerMat);
    torso.position.y = 0.08;
    cat.add(torso);

    // White Chest Bib
    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.04), whiteMat);
    bib.position.set(0, 0.07, 0.16);
    cat.add(bib);

    // Cat Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, 0.16), gingerMat);
    head.position.set(0, 0.17, 0.15);
    cat.add(head);

    // Pointed Ears
    [-0.06, 0.06].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.07, 4), gingerMat);
      ear.position.set(ex, 0.27, 0.14);
      ear.rotation.y = Math.PI / 4;
      cat.add(ear);

      const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.05, 4), pinkMat);
      innerEar.position.set(ex, 0.265, 0.15);
      innerEar.rotation.y = Math.PI / 4;
      cat.add(innerEar);
    });

    // Emerald Green Eyes & Pink Nose
    [-0.045, 0.045].forEach(eyeX => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), eyeMat);
      eye.position.set(eyeX, 0.18, 0.23);
      cat.add(eye);
    });
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.015, 0.015), pinkMat);
    nose.position.set(0, 0.15, 0.235);
    cat.add(nose);

    // Articulated Tail (可擺動貓尾巴)
    const tailGroup = new THREE.Group();
    tailGroup.name = 'catTail';
    tailGroup.position.set(0, 0.08, -0.16);
    const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.24, 8), gingerMat);
    tailMesh.position.set(0, 0.1, -0.06);
    tailMesh.rotation.x = -0.65;
    tailGroup.add(tailMesh);
    cat.add(tailGroup);

    group.add(cat);
    return group;
  }

  // 38. Dadaocheng Riverside Floodgate & Leap Ramp (大稻埕淡水河防汛水門與極限越堤跳台)
  createRiversideFloodgate() {
    const group = new THREE.Group();
    group.name = 'riversideFloodgate';
    group.userData = { type: 'floodgate' };

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.85 });
    const crestMat = new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.5 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x37474f, metalness: 0.6, roughness: 0.4 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffd600, roughness: 0.4 });
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.8 });

    // 1. Dual Reinforced Concrete Floodwall Towers (防汛水門左右控制塔)
    [-3.8, 3.8].forEach((tx, idx) => {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(1.8, 7.2, 2.6), concreteMat);
      tower.position.set(tx, 3.6, 0);
      tower.castShadow = true;
      group.add(tower);

      const crest = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.6, 2.8), crestMat);
      crest.position.set(tx, 7.5, 0);
      group.add(crest);

      // Warning Strobe on Tower Top
      const strobe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.28, 12),
        new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xd50000, emissiveIntensity: 2.0 })
      );
      strobe.name = idx === 0 ? 'floodStrobeL' : 'floodStrobeR';
      strobe.position.set(tx, 8.0, 0);
      group.add(strobe);
    });

    // 2. Overhead Gantry & Clearance Header (水門頂部跨樑)
    const gantry = new THREE.Mesh(new THREE.BoxGeometry(9.4, 1.4, 2.6), concreteMat);
    gantry.position.set(0, 6.8, 0);
    group.add(gantry);

    // Clearance Warning Sign: "淡水河防汛水門 限高2.8M 颱風警報關閉"
    const signTex = this.createTextTexture('淡水河防汛水門', '#ffd600', '#d50000', 34, '限高2.8M 平時開啟 颱風關閉');
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.0), new THREE.MeshStandardMaterial({ map: signTex }));
    signMesh.position.set(0, 6.8, 1.32);
    group.add(signMesh);

    // 3. Steel Guillotine Flood Gate (吊掛鋼製防汛水門板)
    const steelGate = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.2, 0.35), steelMat);
    steelGate.position.set(0, 4.9, 0);
    group.add(steelGate);

    // Steel vertical stiffener ribs
    [-2.2, -0.8, 0.8, 2.2].forEach(rx => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.2, 0.45), steelMat);
      rib.position.set(rx, 4.9, 0);
      group.add(rib);
    });

    // 4. Integrated Embankment Leap Ramp (越堤極速飛躍斜坡)
    const rampGroup = new THREE.Group();
    rampGroup.name = 'floodgateRamp';
    rampGroup.position.set(0, 0, 0);

    // Inclined launch ramp surface (rising towards embankment Z: 0)
    const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.35, 9.5), roadMat);
    rampMesh.position.set(0, 1.15, 4.6);
    rampMesh.rotation.x = 0.22; // ~12.6 degrees slope
    rampGroup.add(rampMesh);

    // Upper Embankment Crest Deck (堤頂觀景平面道)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.4, 5.0), roadMat);
    deck.position.set(0, 2.2, -2.4);
    rampGroup.add(deck);

    // Ramp Yellow Safety Railings (兩側防墜警示黃色護欄)
    [-3.0, 3.0].forEach(rx => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 14.0), yellowMat);
      rail.position.set(rx, 1.6, 2.0);
      rampGroup.add(rail);
    });

    group.add(rampGroup);
    group.userData.ramp = rampGroup;

    return group;
  }

  // 39. Temple Plaza Pigeon & Flock (廟埕廣場野鴿與群鴿驚飛物理)
  createPigeon() {
    const pigeon = new THREE.Group();
    pigeon.name = 'pigeon';

    const pigeonMat = new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.6 });
    const neckMat = new THREE.MeshStandardMaterial({ color: 0x455a64, roughness: 0.3, metalness: 0.4 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xffab91, roughness: 0.4 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x212121 });

    // Torso (Cone forward tilted)
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 6), pigeonMat);
    body.rotation.x = Math.PI / 2.3;
    body.position.set(0, 0.1, 0);
    pigeon.add(body);

    // Neck / Breast
    const neck = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), neckMat);
    neck.position.set(0, 0.14, 0.07);
    pigeon.add(neck);

    // Head & Beak
    const headGroup = new THREE.Group();
    headGroup.name = 'pigeonHead';
    headGroup.position.set(0, 0.18, 0.1);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), pigeonMat);
    headGroup.add(head);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.05, 4), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0, 0.045);
    headGroup.add(beak);

    [-0.03, 0.03].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), eyeMat);
      eye.position.set(ex, 0.012, 0.025);
      headGroup.add(eye);
    });
    pigeon.add(headGroup);

    // Articulated Wings (可拍動翅膀)
    const wingL = new THREE.Group();
    wingL.name = 'wingL';
    wingL.position.set(-0.065, 0.11, 0);
    const wingMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.015, 0.09), pigeonMat);
    wingMeshL.position.set(-0.09, 0, 0);
    wingL.add(wingMeshL);
    pigeon.add(wingL);

    const wingR = new THREE.Group();
    wingR.name = 'wingR';
    wingR.position.set(0.065, 0.11, 0);
    const wingMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.015, 0.09), pigeonMat);
    wingMeshR.position.set(0.09, 0, 0);
    wingR.add(wingMeshR);
    pigeon.add(wingR);

    // Tiny legs
    [-0.03, 0.03].forEach(lx => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 4), beakMat);
      leg.position.set(lx, 0.03, 0);
      pigeon.add(leg);
    });

    pigeon.userData = { head: headGroup, wingL, wingR };
    return pigeon;
  }

  createPigeonFlock(count = 7) {
    const flock = new THREE.Group();
    flock.name = 'pigeonFlock';
    flock.userData = { type: 'pigeonFlock', pigeons: [] };

    for (let i = 0; i < count; i++) {
      const p = this.createPigeon();
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const radius = 0.5 + Math.random() * 1.8;
      const px = Math.cos(angle) * radius;
      const pz = Math.sin(angle) * radius;

      p.position.set(px, 0, pz);
      p.rotation.y = Math.random() * Math.PI * 2;
      flock.add(p);

      flock.userData.pigeons.push({
        mesh: p,
        head: p.userData.head,
        wingL: p.userData.wingL,
        wingR: p.userData.wingR,
        basePos: new THREE.Vector3(px, 0, pz),
        flightVel: new THREE.Vector3(),
        flightAngle: angle,
        bobPhase: Math.random() * Math.PI * 2
      });
    }

    return flock;
  }

  // 40. Taiwan CPC Gas Station & Visor Squeegee Pitstop (台灣中油火炬直營站與免熄火洗鏡片)
  createGasStation() {
    const station = new THREE.Group();
    station.name = 'gasStation';
    station.userData = { type: 'gasStation' };

    const cpcBlue = new THREE.MeshStandardMaterial({ color: 0x002868, roughness: 0.35 });
    const cpcRed = new THREE.MeshStandardMaterial({ color: 0xd50000, roughness: 0.35 });
    const cpcWhite = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.35 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.85 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x37474f, metalness: 0.6, roughness: 0.3 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffd600, roughness: 0.4 });
    const glassMat = this.materials.alphardGlass || new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1 });

    // 1. Large Overhead Canopy Roof (大遮雨棚)
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.75, 8.8), cpcWhite);
    canopy.position.set(0, 4.8, 0);
    canopy.castShadow = true;
    station.add(canopy);

    // Blue & Red Fascia trim on canopy edges
    const fasciaBlue = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.35, 8.9), cpcBlue);
    fasciaBlue.position.set(0, 4.85, 0);
    station.add(fasciaBlue);

    const fasciaRed = new THREE.Mesh(new THREE.BoxGeometry(11.32, 0.1, 8.92), cpcRed);
    fasciaRed.position.set(0, 4.65, 0);
    station.add(fasciaRed);

    // CPC Torch Emblem on Front Canopy Fascia (台灣中油火炬三色圓形徽章)
    const logoMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 0.08, 24),
      new THREE.MeshStandardMaterial({ color: 0x002868, emissive: 0x001a40, emissiveIntensity: 0.5 })
    );
    logoMesh.rotation.x = Math.PI / 2;
    logoMesh.position.set(0, 4.85, 4.48);
    logoMesh.name = 'cpcLogo';
    station.add(logoMesh);

    // Inner Red Flame Core
    const flameCore = new THREE.Mesh(
      new THREE.ConeGeometry(0.35, 0.7, 16),
      new THREE.MeshStandardMaterial({ color: 0xd50000, emissive: 0xb71c1c, emissiveIntensity: 1.2 })
    );
    flameCore.position.set(0, 4.95, 4.54);
    station.add(flameCore);

    // 2. Canopy Support Columns (4支鋼骨圓柱)
    const colCoords = [
      [-3.8, -2.6],
      [3.8, -2.6],
      [-3.8, 2.6],
      [3.8, 2.6]
    ];
    colCoords.forEach(pos => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 4.6, 16), cpcBlue);
      col.position.set(pos[0], 2.3, pos[1]);
      col.castShadow = true;
      station.add(col);
    });

    // 3. Dual Fuel Dispenser Islands (雙加油泵島)
    [-2.8, 2.8].forEach((ix, islandIdx) => {
      // Concrete Curb Base with hazard yellow trim
      const islandBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 4.2), concreteMat);
      islandBase.position.set(ix, 0.11, 0);
      station.add(islandBase);

      const curbTrim = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.08, 4.24), yellowMat);
      curbTrim.position.set(ix, 0.2, 0);
      station.add(curbTrim);

      // Dispenser Unit (加油機)
      const pumpUnit = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.6, 1.2), cpcWhite);
      pumpUnit.position.set(ix, 0.95, 0);
      pumpUnit.name = `pumpUnit_${islandIdx}`;
      station.add(pumpUnit);

      // Color-coded Fuel Nozzles (綠92, 藍95, 紅98)
      const nozzleColors = [0x2e7d32, 0x1565c0, 0xd50000];
      [-0.32, 0, 0.32].forEach((nz, ni) => {
        const nozzle = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.35, 0.06),
          new THREE.MeshStandardMaterial({ color: nozzleColors[ni] })
        );
        nozzle.position.set(ix > 0 ? ix + 0.4 : ix - 0.4, 1.1, nz);
        station.add(nozzle);
      });

      // Squeegee Water Bucket & Wiper Tool (洗安全帽鏡片水桶與橡皮刮刀)
      const bucket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.13, 0.32, 12),
        new THREE.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.3 })
      );
      bucket.position.set(ix, 0.38, 1.6);
      bucket.name = `squeegeeBucket_${islandIdx}`;
      station.add(bucket);

      const squeegeeHandle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.55, 6),
        steelMat
      );
      squeegeeHandle.position.set(ix, 0.58, 1.6);
      squeegeeHandle.rotation.x = 0.35;
      station.add(squeegeeHandle);

      // Pump Island Indicator Light
      const pLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 1.5 })
      );
      pLight.name = `pumpLight_${islandIdx}`;
      pLight.position.set(ix, 1.85, 0);
      station.add(pLight);
    });

    // 4. Digital LED Price Totem Tower (中油高聳油價牌)
    const totem = new THREE.Group();
    totem.name = 'priceTotem';
    totem.position.set(6.0, 0, 4.2);

    const totemPole = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.4, 0.5), cpcBlue);
    totemPole.position.y = 2.7;
    totem.add(totemPole);

    const priceTex = this.createTextTexture('台灣中油 CPC', '#002868', '#ffffff', 32, '92:29.8  95:31.3\n98:33.3  柴:27.5');
    const priceBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 2.6),
      new THREE.MeshStandardMaterial({ map: priceTex })
    );
    priceBoard.position.set(0, 3.2, 0.26);
    totem.add(priceBoard);
    station.add(totem);

    // 5. Cashier / Convenience Booth (收銀便利亭)
    const booth = new THREE.Group();
    booth.name = 'cashierBooth';
    booth.position.set(0, 1.3, -3.2);

    const boothBody = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 2.0), cpcWhite);
    booth.add(boothBody);

    const boothGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.2), glassMat);
    boothGlass.position.set(0, 0.2, 1.01);
    booth.add(boothGlass);
    station.add(booth);

    return station;
  }

  // 41. Taiwanese Ting-Zai-Jiao Arcade Corridor (老街騎樓迴廊柱列)
  createArcadeCorridor() {
    const arcade = new THREE.Group();
    arcade.name = 'arcadeCorridor';
    arcade.userData = { type: 'arcadeCorridor', columns: [] };

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xb0bec5, roughness: 0.8 });
    const tileMat = new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.6 });
    const shutterMat = new THREE.MeshStandardMaterial({ color: 0x455a64, metalness: 0.6, roughness: 0.4 });

    // 1. Sidewalk Tile Floor (騎樓抿石子/磨石子地坪)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.15, 18.0), tileMat);
    floor.position.set(0, 0.075, 0);
    arcade.add(floor);

    // 2. 4 Concrete Load-Bearing Columns (4根承重方柱)
    const colZPositions = [-6.75, -2.25, 2.25, 6.75];
    colZPositions.forEach((cz, idx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.8, 0.55), concreteMat);
      col.position.set(1.5, 1.9, cz);
      col.castShadow = true;
      col.name = `arcadeCol_${idx}`;
      arcade.add(col);
      arcade.userData.columns.push(new THREE.Vector3(1.5, 0, cz));
    });

    // 3. Overhead Arcade Header Beam (騎樓承重過樑)
    const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 18.0), concreteMat);
    headerBeam.position.set(1.5, 3.8, 0);
    arcade.add(headerBeam);

    // 4. Inner Wall with Roll-up Iron Shutters (內側建築立面鐵捲門)
    const innerWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.8, 18.0), shutterMat);
    innerWall.position.set(-1.7, 1.9, 0);
    arcade.add(innerWall);

    // 5. Hanging Retro Shop Signboards (騎樓懸掛懷舊招牌)
    const signs = [
      { z: -4.5, title: '老蔡水煎包', bg: '#d50000', fg: '#ffffff', sub: '正宗老字號 肉包菜包' },
      { z: 0, title: '阿宏排氣管', bg: '#1565c0', fg: '#ffd600', sub: '專業改裝 回壓加速管' },
      { z: 4.5, title: '大安鎖匙刻印', bg: '#2e7d32', fg: '#ffffff', sub: '遙控器 配鎖開鎖' }
    ];
    signs.forEach(s => {
      const sTex = this.createTextTexture(s.title, s.bg, s.fg, 30, s.sub);
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.6, 0.7),
        new THREE.MeshStandardMaterial({ map: sTex })
      );
      signMesh.position.set(0, 3.2, s.z);
      signMesh.rotation.y = Math.PI / 2;
      arcade.add(signMesh);
    });

    return arcade;
  }

  // 42. Traditional Taiwanese Breakfast Shop "Yonghe Soy Milk King" (永和豆漿大王與早餐店大冰奶)
  createBreakfastShop() {
    const shop = new THREE.Group();
    shop.name = 'breakfastShop';
    shop.userData = { type: 'breakfastShop' };

    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcfd8dc, metalness: 0.75, roughness: 0.25 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.7 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.4 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffd600, roughness: 0.35 });
    const pastryMat = new THREE.MeshStandardMaterial({ color: 0xffb74d, roughness: 0.5 });
    const teaCupMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });

    // 1. Awning Canopy (紅黃相間斜雨遮與招牌)
    const awning = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.15, 2.6), yellowMat);
    awning.position.set(0, 3.2, 0.4);
    awning.rotation.x = 0.2;
    shop.add(awning);

    // Shop Signboard: "永和豆漿大王 傳統古早味 蛋餅燒餅油條"
    const signTex = this.createTextTexture('永和豆漿大王', '#d32f2f', '#ffffff', 32, '傳統早點 燒餅油條 招牌大冰奶');
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 0.9),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    signBoard.position.set(0, 3.65, 1.4);
    shop.add(signBoard);

    // 2. Stainless Steel Cooking Counter (不鏽鋼料理台與工作台)
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 1.4), steelMat);
    counter.position.set(0, 0.55, 0);
    shop.add(counter);

    // Steaming Soy Milk Cauldron (大型煮豆漿白鐵圓桶鍋)
    const cauldron = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.38, 0.65, 16),
      steelMat
    );
    cauldron.position.set(-1.3, 1.35, 0.1);
    cauldron.name = 'soyMilkCauldron';
    shop.add(cauldron);

    // Flat Griddle for Egg Pancakes (煎蛋餅平面鑄鐵鍋)
    const griddle = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.08, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.8 })
    );
    griddle.position.set(0.1, 1.15, 0.1);
    shop.add(griddle);

    // Golden Scallion Egg Pancakes on griddle
    [-0.3, 0.3].forEach(gx => {
      const danbing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 12), pastryMat);
      danbing.position.set(0.1 + gx, 1.22, 0.1);
      shop.add(danbing);
    });

    // Bamboo Display Shelf with Crullers (油條燒餅竹蒸架)
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.35, 0.6), woodMat);
    shelf.position.set(1.4, 1.3, 0);
    shop.add(shelf);

    // Golden Crullers (金黃酥脆油條)
    [-0.15, 0.15].forEach(oy => {
      const youtiao = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), pastryMat);
      youtiao.rotation.z = Math.PI / 2;
      youtiao.position.set(1.4, 1.5 + oy, 0);
      shop.add(youtiao);
    });

    // 3. Giant Legendary Cups of Iced Milk Tea (招牌大冰奶外帶杯)
    const teaCupGroup = new THREE.Group();
    teaCupGroup.name = 'icedMilkTeaCup';
    teaCupGroup.position.set(0.8, 1.25, 0.45);

    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.28, 14), teaCupMat);
    teaCupGroup.add(cup);

    // Red Straw
    const straw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.42, 6),
      redMat
    );
    straw.position.set(0.02, 0.16, 0.02);
    straw.rotation.z = 0.22;
    teaCupGroup.add(straw);
    shop.add(teaCupGroup);

    // 4. Red Plastic Stools (台灣辦桌經典紅色塑膠椅)
    const stoolMat = new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.5 });
    [-1.2, 0, 1.2].forEach(sx => {
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.45, 10), stoolMat);
      stool.position.set(sx, 0.225, 1.6);
      shop.add(stool);
    });

    return shop;
  }

  // 43. Retro Night Market Pinball & Marble Table Stall (夜市木造復古彈珠台與小鋼珠遊戲攤)
  createPinballStall() {
    const stall = new THREE.Group();
    stall.name = 'pinballStall';
    stall.userData = { type: 'pinballStall' };

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.7 });
    const tableTopMat = new THREE.MeshStandardMaterial({ color: 0xffecb3, roughness: 0.5 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.8, roughness: 0.2 });
    const acrylicMat = this.materials.glassClear || new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: 0.4 });

    // 1. Colorful Striped Tent Canopy (紅白相間夜市帳篷遮雨棚)
    const tentRoof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.2, 4), redMat);
    tentRoof.position.set(0, 3.2, 0);
    tentRoof.rotation.y = Math.PI / 4;
    stall.add(tentRoof);

    // Neon Header Sign: "古早味打彈珠 獎品香腸冬瓜茶"
    const signTex = this.createTextTexture('古早味打彈珠', '#e53935', '#ffffff', 32, '連線送烤香腸 冬瓜茶');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 0.7),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(0, 2.7, 1.2);
    stall.add(sign);

    // 2. Wooden Pinball Table Base (傾斜木造打彈珠台)
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 1.8), woodMat);
    base.position.set(0, 0.45, 0);
    stall.add(base);

    // Slanted Playfield Board (傾斜式彈珠走道)
    const playfield = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 1.5), tableTopMat);
    playfield.position.set(0, 0.95, 0.05);
    playfield.rotation.x = 0.22; // angled upwards
    stall.add(playfield);

    // Transparent Acrylic Glass Cover (壓克力玻璃防護蓋)
    const cover = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.02, 1.52), acrylicMat);
    cover.position.set(0, 1.05, 0.05);
    cover.rotation.x = 0.22;
    stall.add(cover);

    // Brass Deflection Pins (走道黃銅擋釘陣列)
    for (let row = 0; row < 3; row++) {
      for (let col = -3; col <= 3; col++) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.08, 6), brassMat);
        pin.position.set(col * 0.3, 1.0 + row * 0.05, -0.3 + row * 0.35);
        stall.add(pin);
      }
    }

    // Spring Plunger Handle on the right side (彈簧發射把手)
    const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.35, 8), redMat);
    plunger.rotation.x = Math.PI / 2;
    plunger.position.set(1.2, 0.88, 0.8);
    plunger.name = 'pinballPlunger';
    stall.add(plunger);

    // Glowing LED Score Light Bar across top (跑馬燈獎品計分光條)
    const lightBar = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.1, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 1.8 })
    );
    lightBar.position.set(0, 1.25, -0.65);
    lightBar.name = 'pinballLightBar';
    stall.add(lightBar);

    // Hanging Grilled Sausage Prize Rack (吊掛烤香腸獎品區)
    const sausageRack = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.05), brassMat);
    sausageRack.position.set(0, 2.1, 0.6);
    stall.add(sausageRack);

    [-0.5, 0, 0.5].forEach(sx => {
      const sausage = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.28, 8), redMat);
      sausage.position.set(sx, 1.95, 0.6);
      stall.add(sausage);
    });

    return stall;
  }

  // 44. Traditional Taiwanese Fresh Fruit Stall & Watermelon Mountain (台灣在地青果行與西瓜山彈跳)
  createFruitStall() {
    const stall = new THREE.Group();
    stall.name = 'fruitStall';
    stall.userData = { type: 'fruitStall' };

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.7 });
    const greenAwningMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.4 });
    const melonMat = new THREE.MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.3 });
    const pineappleMat = new THREE.MeshStandardMaterial({ color: 0xfbc02d, roughness: 0.6 });

    // 1. Green-and-White Fruit Stand Awning (青果行綠白斜遮棚)
    const awning = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 2.4), greenAwningMat);
    awning.position.set(0, 3.0, 0.3);
    awning.rotation.x = 0.22;
    stall.add(awning);

    // Header Signboard: "台灣在地青果行 金鑽鳳梨 花蓮西瓜"
    const signTex = this.createTextTexture('台灣產地青果行', '#2e7d32', '#ffffff', 32, '花蓮大西瓜 關廟金鑽鳳梨');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.0, 0.8),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(0, 3.4, 1.25);
    stall.add(sign);

    // 2. Stepped Wooden Display Shelves (斜面水果木階架)
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.8, 1.6), woodMat);
    shelf.position.set(0, 0.4, 0);
    stall.add(shelf);

    // Wooden Crates of Golden Pineapples (一箱箱金鑽鳳梨)
    [-1.2, -0.4].forEach(px => {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 0.7), woodMat);
      crate.position.set(px, 0.95, -0.2);
      stall.add(crate);

      const pineapple = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.32, 8), pineappleMat);
      pineapple.position.set(px, 1.2, -0.2);
      stall.add(pineapple);
    });

    // 3. Watermelon Mountain Spring Bumper (前置大西瓜山防撞緩衝堆)
    const melonGroup = new THREE.Group();
    melonGroup.name = 'watermelonPyramid';
    melonGroup.position.set(0.9, 0, 0.5);

    // Base layer of watermelons (4 large round melons)
    const melonPositions = [
      [-0.25, 0.3, -0.2],
      [0.25, 0.3, -0.2],
      [-0.25, 0.3, 0.2],
      [0.25, 0.3, 0.2],
      [0, 0.65, 0] // Apex top melon
    ];
    melonPositions.forEach(mp => {
      const melon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), melonMat);
      melon.position.set(mp[0], mp[1], mp[2]);
      melon.scale.set(1.0, 1.15, 1.0);
      melonGroup.add(melon);
    });

    stall.add(melonGroup);
    stall.userData.watermelonBumper = melonGroup;

    return stall;
  }

  // 45. Traditional Taiwanese Barber Shop with Spinning Barber Pole (傳統男子理髮與旋轉三色燈柱)
  createBarberShop() {
    const shop = new THREE.Group();
    shop.name = 'barberShop';
    shop.userData = { type: 'barberShop' };

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x00796b, roughness: 0.6 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xcfd8dc, metalness: 0.6, roughness: 0.3 });
    const glassMat = this.materials.alphardGlass || new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1 });
    const chromeMat = this.materials.chrome || new THREE.MeshStandardMaterial({ color: 0xeeeeee, metalness: 0.85, roughness: 0.15 });

    // 1. Shop Building Frontage (復古墨綠磁磚店面)
    const facade = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.4, 1.8), wallMat);
    facade.position.set(0, 1.7, 0);
    facade.castShadow = true;
    shop.add(facade);

    // Large Front Display Window
    const windowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), glassMat);
    windowMesh.position.set(-0.6, 1.6, 0.91);
    shop.add(windowMesh);

    // Signboard: "傳統男子理髮 專業修面刮鬍"
    const signTex = this.createTextTexture('傳統男子理髮', '#ffffff', '#d32f2f', 32, '專業理容 修面刮鬍 電熱毛巾');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 0.75),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(0, 3.1, 0.92);
    shop.add(sign);

    // 2. Spinning Tricolor Barber Pole Cylinder (傳統三色螺旋霓虹旋轉柱)
    const poleGroup = new THREE.Group();
    poleGroup.name = 'barberPole';
    poleGroup.position.set(1.6, 2.0, 1.05);

    // Chrome Mount Brackets
    [-0.55, 0.55].forEach(by => {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.28), chromeMat);
      bracket.position.set(0, by, -0.08);
      poleGroup.add(bracket);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), chromeMat);
      cap.position.set(0, by, 0);
      poleGroup.add(cap);
    });

    // Glass Outer Cylinder
    const glassTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.98, 16),
      new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })
    );
    poleGroup.add(glassTube);

    // Inner Spinning Helix Mesh (紅白藍三色螺旋芯)
    const helixCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.95, 12),
      new THREE.MeshStandardMaterial({ color: 0xd32f2f, emissive: 0x1565c0, emissiveIntensity: 0.6 })
    );
    helixCore.name = 'barberHelix';
    poleGroup.add(helixCore);

    shop.add(poleGroup);
    shop.userData.barberPole = helixCore;
    shop.userData.barberHelix = helixCore;

    // 3. Vintage Red Vinyl Barber Chair visible inside (復古紅色升降理髮椅)
    const chair = new THREE.Group();
    chair.position.set(-0.6, 0, 0.1);
    const chairBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12), chromeMat);
    chairBase.position.y = 0.04;
    const chairStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), chromeMat);
    chairStem.position.y = 0.29;
    const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.45), new THREE.MeshStandardMaterial({ color: 0xb71c1c }));
    chairSeat.position.y = 0.55;
    chair.add(chairBase, chairStem, chairSeat);
    shop.add(chair);

    return shop;
  }

  // 46. Street Corner Tu-Di-Gong Earth God Shrine (街角福德正神土地公廟與祈福金爐)
  createEarthGodShrine() {
    const shrine = new THREE.Group();
    shrine.name = 'earthGodShrine';
    shrine.userData = { type: 'earthGodShrine' };

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.75 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.4 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.6, roughness: 0.3 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xffb300, metalness: 0.8, roughness: 0.2 });

    // 1. Miniature Stone Shrine Structure (石造燕尾翹脊土地公廟身)
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.3, 1.6), stoneMat);
    base.position.y = 0.15;
    shrine.add(base);

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.2), redMat);
    body.position.set(0, 1.0, 0);
    shrine.add(body);

    // Ornate Swallowtail Ridge Roof (閩南傳統燕尾翹脊金瓦頂)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.35, 1.5), goldMat);
    roof.position.set(0, 1.85, 0);
    shrine.add(roof);

    // Front Swallowtail Horns
    [-0.95, 0.95].forEach(rx => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.45, 4), goldMat);
      horn.position.set(rx, 2.1, 0);
      horn.rotation.z = rx > 0 ? -0.45 : 0.45;
      shrine.add(horn);
    });

    // Golden Plaque: "福德正神"
    const plaqueTex = this.createTextTexture('福德正神', '#b71c1c', '#ffd54f', 36, '保佑平安 一路發財');
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.4),
      new THREE.MeshStandardMaterial({ map: plaqueTex })
    );
    plaque.position.set(0, 1.4, 0.61);
    shrine.add(plaque);

    // Golden Incense Urn (銅香爐與三炷清香)
    const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.14, 12), brassMat);
    urn.position.set(0, 0.45, 0.55);
    urn.name = 'shrineIncenseUrn';
    shrine.add(urn);
    shrine.userData.shrineIncenseUrn = urn;

    // Burning Joss Sticks with Glowing Tips
    [-0.03, 0, 0.03].forEach(jx => {
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, 0.22, 4),
        new THREE.MeshStandardMaterial({ color: 0xd32f2f, emissive: 0xff3d00, emissiveIntensity: 1.8 })
      );
      stick.position.set(jx, 0.58, 0.55);
      shrine.add(stick);
    });

    // 2. Hexagonal Joss Paper Gold Furnace (八卦六角金爐)
    const furnaceGroup = new THREE.Group();
    furnaceGroup.name = 'goldFurnace';
    furnaceGroup.position.set(1.5, 0, 0.3);

    const furnaceBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.95, 6), redMat);
    furnaceBody.position.y = 0.48;
    furnaceGroup.add(furnaceBody);

    const furnaceRoof = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.45, 6), goldMat);
    furnaceRoof.position.y = 1.15;
    furnaceGroup.add(furnaceRoof);

    // Glowing Ember Port in front
    const ember = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xff6d00, emissive: 0xff3d00, emissiveIntensity: 2.2 })
    );
    ember.position.set(0, 0.38, 0.33);
    furnaceGroup.add(ember);

    shrine.add(furnaceGroup);
    shrine.userData.goldFurnace = furnaceGroup;
    return shrine;
  }

  // 47. Uncle Sausage's Charcoal Grill Cart & Raw Garlic (香腸伯炭烤香腸與生大蒜發財車)
  createSausageCart() {
    const cart = new THREE.Group();
    cart.name = 'sausageCart';
    cart.userData = { type: 'sausageCart' };

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.8 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcfd8dc, metalness: 0.7, roughness: 0.3 });
    const sausageMat = new THREE.MeshStandardMaterial({ color: 0xc2185b, roughness: 0.35 });
    const garlicMat = new THREE.MeshStandardMaterial({ color: 0xfffde7, roughness: 0.5 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.4 });

    // 1. Mobile Wooden Cart Body with Dual Bike Wheels (傳統木造手推發財車)
    const cartBox = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 1.2), redMat);
    cartBox.position.set(0, 0.75, 0);
    cart.add(cartBox);

    // Signboard: "香腸伯 黑豬肉炭烤香腸 免費附大蒜 十八仔打香腸"
    const signTex = this.createTextTexture('香腸伯炭烤香腸', '#d32f2f', '#ffd600', 32, '黑豬肉古早味 免費附大蒜 十八仔打香腸');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 0.55),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(0, 0.75, 0.61);
    cart.add(sign);

    // Spoked Cart Wheels
    [-0.95, 0.95].forEach(wx => {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.38, 0.08, 16),
        new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.6 })
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.38, 0);
      cart.add(wheel);
    });

    // 2. Stainless Steel Charcoal Grill with Glowing Coals (炭烤爐與紅熱木炭)
    const grill = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 0.65), steelMat);
    grill.position.set(-0.35, 1.3, 0);
    cart.add(grill);

    const coals = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.05, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xff3d00, emissive: 0xff1744, emissiveIntensity: 2.0 })
    );
    coals.position.set(-0.35, 1.4, 0);
    cart.add(coals);

    // Sizzling Red Sausages on the Grill (烤網上的黑豬肉香腸)
    [-0.2, 0, 0.2].forEach((sz, si) => {
      const sausage = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.38, 8), sausageMat);
      sausage.rotation.z = Math.PI / 2;
      sausage.position.set(-0.35, 1.46, sz);
      cart.add(sausage);
    });

    // 3. Hanging Strings of Fresh Raw Garlic (整串辛辣生大蒜)
    const garlicGroup = new THREE.Group();
    garlicGroup.name = 'rawGarlicBunch';
    garlicGroup.position.set(0.65, 1.5, 0.35);

    for (let g = 0; g < 6; g++) {
      const clove = new THREE.Mesh(new THREE.DodecahedronGeometry(0.065, 1), garlicMat);
      clove.position.set((g % 2 === 0 ? 0.04 : -0.04), -g * 0.09, 0);
      garlicGroup.add(clove);
    }
    cart.add(garlicGroup);
    cart.userData.garlic = garlicGroup;
    cart.userData.rawGarlicBunch = garlicGroup;

    // 4. Ceramic Dice Bowl for Si-Ba-La Game (十八仔打香腸公碗)
    const diceBowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.12, 0.12, 14),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
    );
    diceBowl.name = 'diceBowl';
    diceBowl.position.set(0.55, 1.25, -0.2);
    cart.add(diceBowl);
    cart.userData.diceBowl = diceBowl;

    // 4 Tiny Dice inside
    [-0.04, 0.04].forEach(dx => {
      [-0.04, 0.04].forEach(dz => {
        const die = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), redMat);
        die.position.set(0.55 + dx, 1.3, -0.2 + dz);
        cart.add(die);
      });
    });

    return cart;
  }

  // 48. Traditional Taiwanese Scooter Repair & Emission Test Station (傳統機車行與排氣定檢站)
  createScooterRepairShop() {
    const shop = new THREE.Group();
    shop.name = 'scooterRepairShop';
    shop.userData = { type: 'scooterRepairShop' };

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.7 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xb0bec5, metalness: 0.75, roughness: 0.25 });
    const liftMat = new THREE.MeshStandardMaterial({ color: 0xfbc02d, roughness: 0.4 }); // Industrial yellow lift
    const tireRubberMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.85 });

    // 1. Garage Workshop Facade & Interior Bay
    const facade = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.4, 2.2), wallMat);
    facade.position.set(0, 1.7, 0);
    shop.add(facade);

    // Roll-up overhead shutter header
    const shutterHeader = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.45, 0.3), steelMat);
    shutterHeader.position.set(0, 2.8, 1.05);
    shop.add(shutterHeader);

    // Signboard: "正大機車專業行 機車排氣定檢合格站 免費充氣 道路救援"
    const signTex = this.createTextTexture('正大機車行', '#ffffff', '#0277bd', 32, '排氣定檢合格站 免費打氣 道路救援 大小保養');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 0.7),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(0, 3.2, 1.12);
    shop.add(sign);

    // Environmental Protection Bureau Green Label Emission Totem (環保局排氣定檢合格標章)
    const epbTex = this.createTextTexture('排氣定檢站', '#ffffff', '#2e7d32', 28, 'EPA QUALIFIED STATION');
    const epbTotem = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 1.4),
      new THREE.MeshStandardMaterial({ map: epbTex })
    );
    epbTotem.position.set(2.1, 1.8, 1.12);
    shop.add(epbTotem);

    // 2. Heavy-duty Hydraulic Motorcycle Lift (機車專用油壓升降台)
    const lift = new THREE.Group();
    lift.name = 'hydraulicLift';
    lift.position.set(-0.6, 0.05, 0.4);

    const liftBase = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 2.0), steelMat);
    liftBase.position.y = 0.04;
    lift.add(liftBase);

    const liftPlatform = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 1.8), liftMat);
    liftPlatform.position.y = 0.28;
    lift.add(liftPlatform);

    // Scissor linkage struts
    const scissorL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 6), steelMat);
    scissorL.rotation.x = Math.PI / 4;
    scissorL.position.set(0.35, 0.16, 0);
    lift.add(scissorL);

    const scissorR = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 6), steelMat);
    scissorR.rotation.x = -Math.PI / 4;
    scissorR.position.set(-0.35, 0.16, 0);
    lift.add(scissorR);

    shop.add(lift);
    shop.userData.hydraulicLift = lift;

    // 3. Overhead Pneumatic Air Hose Reel (氣壓自動捲線打氣管)
    const airReel = new THREE.Group();
    airReel.name = 'airHoseReel';
    airReel.position.set(1.4, 2.5, 0.8);

    const reelDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.5 })
    );
    reelDrum.rotation.z = Math.PI / 2;
    airReel.add(reelDrum);

    // Yellow coiled air hose
    const hoseCoil = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.03, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.5 })
    );
    hoseCoil.rotation.y = Math.PI / 2;
    airReel.add(hoseCoil);

    shop.add(airReel);
    shop.userData.airReel = airReel;

    // 4. Scooter Tire Stack / Tire Rack (輪胎陳列架)
    const tireRack = new THREE.Group();
    tireRack.name = 'tireRack';
    tireRack.position.set(-1.8, 0, 0.7);

    for (let t = 0; t < 4; t++) {
      const tire = new THREE.Mesh(
        new THREE.TorusGeometry(0.25, 0.08, 10, 18),
        tireRubberMat
      );
      tire.rotation.x = Math.PI / 2;
      tire.position.y = 0.1 + t * 0.18;
      tireRack.add(tire);
    }
    shop.add(tireRack);
    shop.userData.tireRack = tireRack;

    return shop;
  }

  // 49. Traditional Herbal Tea & Grass Jelly Shop (萬華青草巷百年老字號草藥茶鋪)
  createHerbalTeaShop() {
    const shop = new THREE.Group();
    shop.name = 'herbalTeaShop';
    shop.userData = { type: 'herbalTeaShop' };

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.8 });
    const tileMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.5 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xffb300, metalness: 0.85, roughness: 0.2 });
    const herbMat = new THREE.MeshStandardMaterial({ color: 0x33691e, roughness: 0.9 });

    // 1. Herbal Shop Facade
    const facade = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.4, 1.8), woodMat);
    facade.position.set(0, 1.7, 0);
    shop.add(facade);

    // Eaves with green glazed tiles
    const eaves = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.25, 0.7), tileMat);
    eaves.position.set(0, 3.25, 0.95);
    shop.add(eaves);

    // Signboard: "萬華青草巷 百年古早味 苦茶 百草茶 仙草蜜 清涼退火"
    const signTex = this.createTextTexture('萬華百年青草茶', '#ffffff', '#1b5e20', 32, '退火生津 苦茶仙草 百草茶 生津止渴');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 0.7),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(0, 3.0, 0.92);
    shop.add(sign);

    // 2. Giant Polished Brass Herbal Tea Cauldron (雙龍抱柱純銅大茶壺/保溫冷熱飲水槽)
    const cauldronGroup = new THREE.Group();
    cauldronGroup.name = 'teaCauldron';
    cauldronGroup.position.set(-0.7, 0.95, 0.8);

    const cauldronBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.3, 0.75, 16),
      brassMat
    );
    cauldronGroup.add(cauldronBody);

    const cauldronLid = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 0.2, 16),
      brassMat
    );
    cauldronLid.position.y = 0.45;
    cauldronGroup.add(cauldronLid);

    // Dual dispensing spigots
    [-0.15, 0.15].forEach(sx => {
      const spigot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.14, 8),
        brassMat
      );
      spigot.rotation.x = Math.PI / 2;
      spigot.position.set(sx, -0.15, 0.32);
      cauldronGroup.add(spigot);
    });

    shop.add(cauldronGroup);
    shop.userData.teaCauldron = cauldronGroup;

    // 3. Hanging Bundles of Dried Medicinal Herbs (屋簷懸掛風乾青草束)
    [-1.5, -0.1, 1.2, 1.8].forEach((hx) => {
      const herbBundle = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.55, 6),
        herbMat
      );
      herbBundle.rotation.x = Math.PI;
      herbBundle.position.set(hx, 2.7, 0.9);
      shop.add(herbBundle);
    });

    return shop;
  }

  // 50. Scooter Waterfall Raincoat Street Peddler (暴雨機車族救星 雨衣阿姨活動小攤車)
  createRaincoatVendor() {
    const stall = new THREE.Group();
    stall.name = 'raincoatVendor';
    stall.userData = { type: 'raincoatVendor' };

    const clothYellow = new THREE.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.3 }); // Iconic Taiwan yellow raincoat
    const clothBlue = new THREE.MeshStandardMaterial({ color: 0x0288d1, roughness: 0.3 });
    const clothPink = new THREE.MeshStandardMaterial({ color: 0xe91e63, roughness: 0.3 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 });
    const umbrellaMat = new THREE.MeshStandardMaterial({ color: 0x0277bd, roughness: 0.4 });

    // 1. Large Street Market Umbrella Awning (路邊營業遮雨大陽傘)
    const umbrellaPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 2.4, 8),
      new THREE.MeshStandardMaterial({ color: 0xeeeeee, metalness: 0.7 })
    );
    umbrellaPole.position.y = 1.2;
    stall.add(umbrellaPole);

    const umbrellaCanopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.6, 0.6, 12),
      umbrellaMat
    );
    umbrellaCanopy.position.y = 2.4;
    stall.add(umbrellaCanopy);

    // 2. Folding Merchandise Display Table (折疊擺攤商品桌)
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.75, 0.9), woodMat);
    table.position.set(0, 0.38, 0);
    stall.add(table);

    // Signboard: "暴雨必備 雙拉鍊小飛俠雨衣 特價$100 加厚鞋套"
    const signTex = this.createTextTexture('雨衣阿姨專賣', '#ffffff', '#e65100', 32, '雙拉鍊一件式雨衣 防暴雨鞋套 機車專用');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.45),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(0, 0.55, 0.46);
    stall.add(sign);

    // 3. Stacks of Packaged Raincoats in Taiwan Neon Colors (整齊堆疊的袋裝雨衣)
    const colors = [clothYellow, clothBlue, clothPink];
    for (let rx = -0.55; rx <= 0.55; rx += 0.55) {
      for (let rz = -0.2; rz <= 0.2; rz += 0.25) {
        const mat = colors[Math.floor(Math.random() * colors.length)];
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.2), mat);
        pack.position.set(rx, 0.88, rz);
        stall.add(pack);
      }
    }

    // 4. Mannequin / Display Hanger with Iconic Bright Yellow Raincoat (招牌黃色一件式長雨衣)
    const hangerGroup = new THREE.Group();
    hangerGroup.name = 'yellowRaincoatDisplay';
    hangerGroup.position.set(1.1, 0.7, 0);

    const coatBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.35, 1.2, 10),
      clothYellow
    );
    coatBody.position.y = 0.6;
    hangerGroup.add(coatBody);

    const coatHood = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 10),
      clothYellow
    );
    coatHood.position.y = 1.25;
    hangerGroup.add(coatHood);

    stall.add(hangerGroup);
    stall.userData.raincoatDisplay = hangerGroup;

    return stall;
  }

  // 51. Chunghwa Post Green Delivery Scooter (中華郵政野狼綠色郵務車)
  createChunghwaPostScooter() {
    const group = new THREE.Group();
    group.name = 'chunghwaPostScooter';
    group.userData = { type: 'chunghwaPostScooter' };

    const greenMat = new THREE.MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.4 }); // Iconic Chunghwa Post green
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const chromeMat = this.materials?.chrome || new THREE.MeshStandardMaterial({ color: 0xeeeeee, metalness: 0.85, roughness: 0.2 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.85 });
    const canvasMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.8 }); // Green heavy canvas
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.9 });

    // 1. Scooter Chassis & Cowl
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.45, 1.25), greenMat);
    chassis.position.set(0, 0.48, 0);
    chassis.castShadow = true;
    group.add(chassis);

    // Front wind deflector & headlamp
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.28), greenMat);
    cowl.position.set(0, 0.72, 0.55);
    group.add(cowl);

    const headlight = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: 0xfffde7, emissive: 0xfff59d, emissiveIntensity: 1.5 })
    );
    headlight.rotation.x = Math.PI / 2;
    headlight.position.set(0, 0.78, 0.71);
    group.add(headlight);

    // Clear Windshield
    const windshield = new THREE.Mesh(
      new THREE.PlaneGeometry(0.38, 0.35),
      new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, roughness: 0.1 })
    );
    windshield.position.set(0, 1.08, 0.52);
    group.add(windshield);

    // Post Logo emblem on front cowl
    const logoTex = this.createTextTexture('郵', '#1b5e20', '#ffffff', 40, 'POST');
    const logoMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.085, 16),
      new THREE.MeshStandardMaterial({ map: logoTex })
    );
    logoMesh.position.set(0, 0.65, 0.7);
    group.add(logoMesh);
    group.userData.postLogo = logoMesh;

    // Handlebars
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.75, 8), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.96, 0.45);
    group.add(bar);

    // Wheels
    [-0.52, 0.52].forEach(wz => {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.065, 10, 18), tireMat);
      wheel.position.set(0, 0.22, wz);
      group.add(wheel);
    });

    // Seat
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.58), seatMat);
    seat.position.set(0, 0.75, -0.1);
    group.add(seat);

    // 2. Heavy-duty Side Canvas Mail Delivery Panniers (雙側綠色帆布大郵袋)
    const bagsGroup = new THREE.Group();
    bagsGroup.name = 'postMailBags';
    [-0.26, 0.26].forEach(bx => {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.52), canvasMat);
      bag.position.set(bx, 0.55, -0.42);
      bagsGroup.add(bag);

      // White reflective stripe across bag
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.05, 0.53), whiteMat);
      stripe.position.set(bx, 0.55, -0.42);
      bagsGroup.add(stripe);
    });
    group.add(bagsGroup);
    group.userData.postMailBags = bagsGroup;

    // 3. Rear Metal Parcel Cargo Rack with Bundled Letters (車尾鐵製郵件貨架)
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.35), chromeMat);
    rack.position.set(0, 0.8, -0.56);
    group.add(rack);

    // Letter packages
    const mailBundle = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.18, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 })
    );
    mailBundle.position.set(0, 0.91, -0.56);
    group.add(mailBundle);

    return group;
  }

  // 52. Taiwan Wedding Procession Lead Car (台灣迎娶禮車車隊與車頭彩帶)
  createWeddingCar() {
    const group = new THREE.Group();
    group.name = 'weddingCar';
    group.userData = { type: 'weddingCar' };

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.4, roughness: 0.3 }); // Black luxury sedan
    const glassMat = this.materials?.alphardGlass || new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1 });
    const chromeMat = this.materials?.chrome || new THREE.MeshStandardMaterial({ color: 0xeeeeee, metalness: 0.85, roughness: 0.2 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xd50000, roughness: 0.4 }); // Festive red ribbon
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf48fb1, roughness: 0.5 }); // Rosette pink
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.85 });

    // 1. Luxury Sedan Body & Cabin
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 4.4), bodyMat);
    lowerBody.position.set(0, 0.48, 0);
    lowerBody.castShadow = true;
    group.add(lowerBody);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 2.2), bodyMat);
    cabin.position.set(0, 1.05, -0.15);
    group.add(cabin);

    // Windows
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.52), glassMat);
    windshield.rotation.x = -Math.PI / 4;
    windshield.position.set(0, 1.08, 0.96);
    group.add(windshield);

    const rearWindow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.52), glassMat);
    rearWindow.rotation.x = Math.PI / 4;
    rearWindow.position.set(0, 1.08, -1.26);
    group.add(rearWindow);

    // Wheels
    [[-0.95, 1.25], [0.95, 1.25], [-0.95, -1.25], [0.95, -1.25]].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 16), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.34, wz);
      group.add(wheel);
    });

    // 2. Giant Festive Red Wedding Ribbon (車頭車頂迎娶大紅彩帶)
    const ribbonGroup = new THREE.Group();
    ribbonGroup.name = 'weddingRibbon';

    // Hood diagonal ribbons crossing to roof
    [-0.35, 0.35].forEach(rx => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 1.6), ribbonMat);
      rib.position.set(rx, 0.83, 1.35);
      ribbonGroup.add(rib);
    });

    // Giant Red & Pink Rosette Centerpiece on Hood (車頭大紅花採球)
    const rosette = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), ribbonMat);
    rosette.scale.set(1.4, 0.7, 1.4);
    rosette.position.set(0, 0.88, 1.3);
    rosette.name = 'weddingRosette';
    ribbonGroup.add(rosette);

    // Pink bow accents
    [-0.22, 0.22].forEach(bx => {
      const bow = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), pinkMat);
      bow.position.set(bx, 0.88, 1.3);
      ribbonGroup.add(bow);
    });

    group.add(ribbonGroup);
    group.userData.weddingRibbon = ribbonGroup;
    group.userData.rosette = rosette;

    // 3. Mirror & Door Handle Pink Rosettes (車門把手粉紅彩球)
    [[-0.98, 0.85, 0.4], [0.98, 0.85, 0.4], [-0.98, 0.85, -0.7], [0.98, 0.85, -0.7]].forEach(([dx, dy, dz]) => {
      const doorRosette = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), pinkMat);
      doorRosette.position.set(dx, dy, dz);
      group.add(doorRosette);
    });

    // 4. Hazard Warning Blinkers
    const blinkerMat = new THREE.MeshStandardMaterial({ color: 0xff9800, emissive: 0xff6d00, emissiveIntensity: 2.0 });
    [[-0.85, 0.6, 2.22], [0.85, 0.6, 2.22], [-0.85, 0.6, -2.22], [0.85, 0.6, -2.22]].forEach(([bx, by, bz], idx) => {
      const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.04), blinkerMat);
      blinker.position.set(bx, by, bz);
      blinker.name = `blinker_${idx}`;
      group.add(blinker);
    });

    return group;
  }

  // 53. Taipower High-Altitude Bucket Maintenance Truck (台電高空昇降作業車與絕緣吊桶)
  createTaipowerBucketTruck() {
    const truck = new THREE.Group();
    truck.name = 'taipowerBucketTruck';
    truck.userData = { type: 'taipowerBucketTruck' };

    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xff6f00, roughness: 0.5 }); // Taipower engineering orange
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, metalness: 0.7, roughness: 0.3 });
    const bucketMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }); // Insulated fiberglass bucket
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.85 });
    const rampYellow = new THREE.MeshStandardMaterial({ color: 0xfbc02d, roughness: 0.6 }); // Warning yellow ramp

    // 1. Truck Cab & Flatbed Chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.6, 5.8), orangeMat);
    chassis.position.set(0, 0.7, 0);
    chassis.castShadow = true;
    truck.add(chassis);

    // Driver Cab
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.4, 1.8), orangeMat);
    cab.position.set(0, 1.6, 2.0);
    truck.add(cab);

    // Cab Windshield
    const cabWindow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 0.75),
      new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.2 })
    );
    cabWindow.position.set(0, 1.75, 2.91);
    truck.add(cabWindow);

    // Taipower Bolt Decal
    const tpTex = this.createTextTexture('台電工程', '#ffffff', '#e65100', 32, 'TAIPOWER MAINTENANCE');
    const tpSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.5),
      new THREE.MeshStandardMaterial({ map: tpTex })
    );
    tpSign.position.set(0, 1.5, 2.92);
    truck.add(tpSign);

    // Wheels (6-wheel heavy chassis)
    [[-1.15, 2.0], [1.15, 2.0], [-1.15, -1.0], [1.15, -1.0], [-1.15, -2.0], [1.15, -2.0]].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.32, 16), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.44, wz);
      truck.add(wheel);
    });

    // 2. Elevated Articulated Crane Boom & Insulated Bucket (高空油壓伸臂與絕緣作業吊桶)
    const boomGroup = new THREE.Group();
    boomGroup.name = 'cherryPickerArm';
    boomGroup.position.set(0, 1.2, -1.4);

    // Base Turntable
    const turntable = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 16), steelMat);
    turntable.position.y = 0.18;
    boomGroup.add(turntable);

    // Primary Boom Arm (reaching up at 45 degrees)
    const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 3.2), steelMat);
    lowerArm.rotation.x = Math.PI / 4;
    lowerArm.position.set(0, 1.4, 0.8);
    boomGroup.add(lowerArm);

    // Secondary Articulated Arm (extending up toward utility lines)
    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 2.8), steelMat);
    upperArm.rotation.x = -Math.PI / 6;
    upperArm.position.set(0, 2.8, 1.8);
    boomGroup.add(upperArm);

    // High-Altitude Insulated Bucket (高空絕緣人員工作斗)
    const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 0.85), bucketMat);
    bucket.position.set(0, 3.6, 2.8);
    bucket.name = 'cherryPickerBucket';
    boomGroup.add(bucket);

    truck.add(boomGroup);
    truck.userData.cherryPickerArm = boomGroup;
    truck.userData.cherryPickerBucket = bucket;

    // 3. Extended Hydraulic Stabilizing Outrigger Stunt Jump Ramp (車側液壓支撐斜坡跳台)
    const rampGroup = new THREE.Group();
    rampGroup.name = 'stuntRamp';
    rampGroup.position.set(-1.8, 0.2, 0);

    const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 2.8), rampYellow);
    rampMesh.rotation.x = 0.22; // 12-degree inclined launch ramp
    rampGroup.add(rampMesh);

    truck.add(rampGroup);
    truck.userData.stuntRamp = rampGroup;

    // 4. Overhead Amber Strobe Beacons on Cab
    const strobe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.12, 10),
      new THREE.MeshStandardMaterial({ color: 0xffa000, emissive: 0xff6f00, emissiveIntensity: 2.5 })
    );
    strobe.position.set(0, 2.38, 2.0);
    strobe.name = 'strobeBeacon';
    truck.add(strobe);
    truck.userData.strobe = strobe;

    return truck;
  }

  // 54. Taipei Metro MRT Elevated Viaduct & Commuter Train Flyby (台北捷運高架橋與電聯車穿梭)
  createMrtViaductSystem() {
    const group = new THREE.Group();
    group.name = 'mrtViaductSystem';
    group.userData = { type: 'mrtViaductSystem' };

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9e9e9e, roughness: 0.8 });
    const trackMat = new THREE.MeshStandardMaterial({ color: 0x424242, metalness: 0.6, roughness: 0.4 });
    const trainMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.3 }); // White train body
    const mrtBlueMat = new THREE.MeshStandardMaterial({ color: 0x0277bd, roughness: 0.4 }); // MRT Blue Line stripe
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x81d4fa, emissiveIntensity: 0.4 });
    const headlightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfffde7, emissiveIntensity: 2.5 });

    // 1. Concrete Viaduct Bridge Deck & Twin Support Pillars (跨道高架橋與雙圓柱橋墩)
    [-12, 12].forEach(px => {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 6.2, 16), concreteMat);
      pier.position.set(px, 3.1, 0);
      pier.castShadow = true;
      group.add(pier);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 3.8), concreteMat);
      cap.position.set(px, 6.2, 0);
      group.add(cap);
    });

    // Elevated Bridge Track Bed (跨越道路的預力混凝土箱型梁)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(32, 0.8, 3.6), concreteMat);
    deck.position.set(0, 6.6, 0);
    group.add(deck);

    // Twin Steel Rails
    [-0.7, 0.7].forEach(rz => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(32, 0.12, 0.1), trackMat);
      rail.position.set(0, 7.06, rz);
      group.add(rail);
    });

    // Concrete Acoustic Guard Walls
    [-1.75, 1.75].forEach(wz => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(32, 1.1, 0.2), concreteMat);
      wall.position.set(0, 7.55, wz);
      group.add(wall);
    });

    // 2. Streamlined 3-Car Taipei MRT Commuter Train (台北捷運三節流線型電聯車)
    const trainGroup = new THREE.Group();
    trainGroup.name = 'mrtTrain';
    trainGroup.position.set(0, 7.1, 0);

    const carLength = 5.8;
    [-1, 0, 1].forEach(carIdx => {
      const car = new THREE.Group();
      car.position.set(carIdx * (carLength + 0.3), 0, 0);

      // Car Body
      const carBody = new THREE.Mesh(new THREE.BoxGeometry(carLength, 1.6, 2.2), trainMat);
      carBody.position.y = 0.9;
      car.add(carBody);

      // Iconic MRT Blue Stripe
      const blueStripe = new THREE.Mesh(new THREE.BoxGeometry(carLength + 0.02, 0.3, 2.22), mrtBlueMat);
      blueStripe.position.y = 0.7;
      car.add(blueStripe);

      // Passenger Windows with Interior Glow
      [-1.5, 0, 1.5].forEach(wx => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.5, 2.24), glassMat);
        win.position.set(wx, 1.1, 0);
        car.add(win);
      });

      // Front / Rear Aerodynamic Nose & Headlights on end cars
      if (carIdx === 1) {
        const nose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.2, 4), trainMat);
        nose.rotation.z = -Math.PI / 2;
        nose.position.set(carLength / 2 + 0.45, 0.9, 0);
        car.add(nose);

        const light = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), headlightMat);
        light.position.set(carLength / 2 + 0.85, 0.8, 0);
        car.add(light);
      } else if (carIdx === -1) {
        const nose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.2, 4), trainMat);
        nose.rotation.z = Math.PI / 2;
        nose.position.set(-carLength / 2 - 0.45, 0.9, 0);
        car.add(nose);
      }

      trainGroup.add(car);
    });

    group.add(trainGroup);
    group.userData.mrtTrain = trainGroup;
    return group;
  }

  // 55. Night Market Stone-Roasted BBQ Corn Stall (夜市石頭碳烤珍珠玉米攤與沙茶醬刷)
  createBbqCornStall() {
    const stall = new THREE.Group();
    stall.name = 'bbqCornStall';
    stall.userData = { type: 'bbqCornStall' };

    const steelMat = new THREE.MeshStandardMaterial({ color: 0xb0bec5, metalness: 0.75, roughness: 0.25 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.4 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfbc02d, roughness: 0.6 }); // Golden grilled corn
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.9 }); // Black river pebbles
    const sauceMat = new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.5 }); // Dark shacha BBQ sauce

    // 1. Mobile Street Pushcart Base
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 1.1), redMat);
    table.position.set(0, 0.45, 0);
    stall.add(table);

    // Signboard: "夜市石頭碳烤玉米 現烤珍珠玉米 獨門沙茶特調醬汁"
    const signTex = this.createTextTexture('石頭炭烤玉米', '#ffffff', '#b71c1c', 32, '現烤珍珠玉米 獨門沙茶醬 素食可');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 0.5),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(0, 0.45, 0.56);
    stall.add(sign);

    // 2. Stone Roaster Pit with Black River Pebbles & Glowing Coals (黑卵石燜烤爐)
    const roaster = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.25, 0.7), steelMat);
    roaster.position.set(-0.3, 0.95, 0);
    stall.add(roaster);

    // River stones layer
    const pebbles = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.08, 0.6),
      stoneMat
    );
    pebbles.position.set(-0.3, 1.05, 0);
    stall.add(pebbles);

    // Glowing charcoal embers under the stones
    const coalGlow = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.04, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xff3d00, emissive: 0xff1744, emissiveIntensity: 2.2 })
    );
    coalGlow.position.set(-0.3, 1.02, 0);
    stall.add(coalGlow);

    // 3. Rotating Corn Cobs on Stainless Steel Skewers (烤架上滋滋旋轉的珍珠玉米)
    const cornGroup = new THREE.Group();
    cornGroup.name = 'cornRotisserie';
    [-0.2, 0, 0.2].forEach(cz => {
      const corn = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.45, 10), yellowMat);
      corn.rotation.z = Math.PI / 2;
      corn.position.set(-0.3, 1.15, cz);
      cornGroup.add(corn);
    });
    stall.add(cornGroup);
    stall.userData.cornRotisserie = cornGroup;

    // 4. Shacha BBQ Sauce Pot with Baster Brush (獨門沙茶醬料桶與調味刷)
    const saucePot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.22, 12), steelMat);
    saucePot.position.set(0.65, 0.98, 0.15);
    stall.add(saucePot);

    const sauceFill = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 12), sauceMat);
    sauceFill.position.set(0.65, 1.07, 0.15);
    stall.add(sauceFill);

    const brush = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 6), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    brush.rotation.z = 0.3;
    brush.position.set(0.68, 1.18, 0.15);
    brush.name = 'bbqBrush';
    stall.add(brush);
    stall.userData.bbqBrush = brush;

    return stall;
  }

  // 56. Traditional Sugarcane Juice Cart with Dual Gear Press (現榨白玉甘蔗原汁雙鋼輪攤車)
  createSugarCaneCart() {
    const cart = new THREE.Group();
    cart.name = 'sugarCaneCart';
    cart.userData = { type: 'sugarCaneCart' };

    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcfd8dc, metalness: 0.75, roughness: 0.25 });
    const caneGreenMat = new THREE.MeshStandardMaterial({ color: 0x558b2f, roughness: 0.5 }); // Fresh sugarcane stalks
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.8 });
    const awningMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.5 });

    // 1. Mobile Cart Body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 1.1), woodMat);
    body.position.set(0, 0.45, 0);
    cart.add(body);

    // Green Striped Awning Eaves
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.15, 1.2), awningMat);
    awning.position.set(0, 1.85, 0);
    cart.add(awning);

    // Awning Support Poles
    [[-0.85, -0.45], [0.85, -0.45], [-0.85, 0.45], [0.85, 0.45]].forEach(([px, pz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.0, 6), steelMat);
      pole.position.set(px, 1.35, pz);
      cart.add(pole);
    });

    // Signboard: "現榨白玉甘蔗汁 天然原汁 生津解渴 純天然不加糖"
    const signTex = this.createTextTexture('白玉甘蔗原汁', '#ffffff', '#1b5e20', 32, '現點現榨 產地直送 天然甘甜 生津解渴');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.45),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(0, 0.5, 0.56);
    cart.add(sign);

    // 2. Dual Counter-Rotating Heavy Steel Press Gears (雙鋼輪齒輪連動榨汁機)
    const gearsGroup = new THREE.Group();
    gearsGroup.name = 'caneGears';
    gearsGroup.position.set(-0.25, 1.12, 0);

    [-0.12, 0.12].forEach((gx) => {
      const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.32, 14), steelMat);
      gear.rotation.x = Math.PI / 2;
      gear.position.set(gx, 0, 0);
      gearsGroup.add(gear);
    });
    cart.add(gearsGroup);
    cart.userData.caneGears = gearsGroup;

    // 3. Bundled Stalks of Fresh Sugarcane (整捆現採新鮮白玉甘蔗)
    const bundleGroup = new THREE.Group();
    bundleGroup.name = 'caneBundle';
    bundleGroup.position.set(0.55, 1.2, 0);

    [-0.08, 0, 0.08].forEach(bx => {
      [-0.08, 0.08].forEach(bz => {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.1, 8), caneGreenMat);
        stalk.position.set(bx, 0, bz);
        bundleGroup.add(stalk);
      });
    });
    cart.add(bundleGroup);
    cart.userData.caneBundle = bundleGroup;

    return cart;
  }

  // 57. Tamsui Fisherman's Wharf Lover's Bridge (淡水漁人碼頭情人橋與白色斜張鋼纜)
  createTamsuiLoversBridge() {
    const bridge = new THREE.Group();
    bridge.name = 'tamsuiLoversBridge';

    const whiteSteelMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.25, metalness: 0.65 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.3, metalness: 0.8 });
    const woodDeckMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.85, metalness: 0.1 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x455a64, roughness: 0.4, metalness: 0.6 });

    // Elevated Wooden Boardwalk Bridge Deck (18m long x 4.8m wide)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.45, 4.8), woodDeckMat);
    deck.position.set(0, 0.75, 0);
    bridge.add(deck);
    bridge.userData.bridgeDeck = deck;

    // Safety Side Railings & Cable Anchors
    [-2.3, 2.3].forEach(rz => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.1, 0.12), railMat);
      rail.position.set(0, 1.45, rz);
      bridge.add(rail);

      for (let rx = -8.0; rx <= 8.0; rx += 2.0) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6), railMat);
        post.position.set(rx, 1.1, rz);
        bridge.add(post);
      }
    });

    // Iconic Sailboat Mast Curved Main Tower Pylon (15m high sloping pylon)
    const towerGroup = new THREE.Group();
    towerGroup.position.set(-6.5, 0.5, 0);

    const mastBase = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 4.0, 10), whiteSteelMat);
    mastBase.position.y = 2.0;
    towerGroup.add(mastBase);

    const mastMid = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 6.0, 10), whiteSteelMat);
    mastMid.position.set(0.6, 6.5, 0);
    mastMid.rotation.z = -0.15;
    towerGroup.add(mastMid);

    const mastTop = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.45, 5.5, 10), whiteSteelMat);
    mastTop.position.set(1.6, 11.5, 0);
    mastTop.rotation.z = -0.22;
    towerGroup.add(mastTop);

    // Glowing Harbor Beacon Light at top
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 2.2 })
    );
    beacon.position.set(2.2, 14.5, 0);
    towerGroup.add(beacon);
    bridge.userData.beaconLight = beacon;
    bridge.add(towerGroup);

    // Radiating Harp Stay Cables (斜張鋼纜)
    [-1.8, 1.8].forEach(cz => {
      [ -4.0, -1.0, 2.0, 5.0, 8.0 ].forEach(dx => {
        const p1 = new THREE.Vector3(-4.5, 13.5, 0);
        const p2 = new THREE.Vector3(dx, 0.95, cz);
        const dist = p1.distanceTo(p2);

        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, dist, 6), cableMat);
        cable.position.copy(p1).add(p2).multiplyScalar(0.5);
        cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
        bridge.add(cable);
      });
    });

    // Bridge Scenic Welcome Sign
    const signTex = this.createTextTexture('淡水漁人碼頭情人橋', '#ffffff', '#00838f', 32, '夕陽餘暉・浪濤海風・單車漫遊');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 0.75),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(-8.8, 1.8, 0);
    sign.rotation.y = Math.PI / 2;
    bridge.add(sign);

    return bridge;
  }

  // 58. Shilin Night Market Grand Neon Archway & Fried Chicken Stall (士林夜市觀光老街霓虹牌樓與大雞排攤)
  createShilinNightMarketArchway() {
    const archway = new THREE.Group();
    archway.name = 'shilinNightMarketArchway';

    const redPillarMat = new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.5, metalness: 0.2 });
    const goldRoofMat = new THREE.MeshStandardMaterial({ color: 0xffb300, roughness: 0.35, metalness: 0.6 });
    const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xcfd8dc, roughness: 0.2, metalness: 0.8 });
    const chickenCrispMat = new THREE.MeshStandardMaterial({ color: 0xd87d27, roughness: 0.9, metalness: 0.1 });

    // Twin Grand Entry Columns (Span 11m across avenue)
    [-5.2, 5.2].forEach(colX => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.2, 0.9), redPillarMat);
      col.position.set(colX, 3.1, 0);
      archway.add(col);

      // Gold base plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 1.2), goldRoofMat);
      plinth.position.set(colX, 0.25, 0);
      archway.add(plinth);

      // Hanging Red Celebration Lantern
      const lantern = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 1.4 })
      );
      lantern.position.set(colX * 0.75, 4.8, 0);
      archway.add(lantern);
    });

    // Traditional Eaves & Palace Tiled Roof Span
    const crossbeam = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.65, 1.1), redPillarMat);
    crossbeam.position.set(0, 5.8, 0);
    archway.add(crossbeam);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.4, 1.8), goldRoofMat);
    roof.position.set(0, 6.3, 0);
    archway.add(roof);

    // Glowing Neon Signboard: "士林夜市觀光老街"
    const signTex = this.createTextTexture('士林觀光夜市', '#ffeb3b', '#b71c1c', 38, '臺灣觀光夜市・豪大大雞排・珍珠奶茶・生煎包');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 1.1),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffeb3b, emissiveIntensity: 0.35 })
    );
    sign.position.set(0, 5.0, 0.56);
    archway.add(sign);

    const backSign = sign.clone();
    backSign.position.set(0, 5.0, -0.56);
    backSign.rotation.y = Math.PI;
    archway.add(backSign);

    // Sizzling Giant Fried Chicken Cutlet Stand (豪大大香酥雞排攤)
    const chickenStall = new THREE.Group();
    chickenStall.name = 'shilinChickenStall';
    chickenStall.position.set(5.8, 0, 1.2);

    // Stainless Steel Deep Fryer Cart
    const fryerBody = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 1.1), stainlessMat);
    fryerBody.position.y = 0.45;
    chickenStall.add(fryerBody);

    // Deep Fryer Tank & Boiling Golden Oil
    const oilTank = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.1, 0.65),
      new THREE.MeshStandardMaterial({ color: 0xffa000, emissive: 0xff8f00, emissiveIntensity: 0.6 })
    );
    oilTank.position.set(-0.35, 0.92, 0);
    chickenStall.add(oilTank);

    // Stainless Wire Rack with Fresh Fried Chicken Cutlets
    const cutletRack = new THREE.Group();
    cutletRack.name = 'cutletRack';
    cutletRack.position.set(0.35, 1.0, 0);

    [-0.15, 0.02, 0.18].forEach((cz, idx) => {
      const cutlet = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.28), chickenCrispMat);
      cutlet.position.set(0, idx * 0.05, cz);
      cutlet.rotation.z = 0.15;
      cutletRack.add(cutlet);
    });
    chickenStall.add(cutletRack);
    chickenStall.userData.cutletRack = cutletRack;

    // Stall Banner
    const bannerTex = this.createTextTexture('豪大大香酥雞排', '#ffffff', '#e65100', 30, '外酥內嫩 特調胡椒鹽 現炸噴香');
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.4),
      new THREE.MeshStandardMaterial({ map: bannerTex })
    );
    banner.position.set(0, 0.5, 0.56);
    chickenStall.add(banner);

    archway.add(chickenStall);
    archway.userData.chickenStall = chickenStall;

    return archway;
  }

  // 59. Maokong Gondola Teahouse & Cable Car Pylon (木柵貓空鐵觀音觀景茶坊與高空纜車)
  createMaokongGondolaTeaHouse() {
    const teahouse = new THREE.Group();
    teahouse.name = 'maokongGondolaTeaHouse';

    const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.8, metalness: 0.15 });
    const woodDeckMat = new THREE.MeshStandardMaterial({ color: 0x795548, roughness: 0.75, metalness: 0.1 });
    const slateTileMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.6, metalness: 0.3 });
    const steelPylonMat = new THREE.MeshStandardMaterial({ color: 0x546e7a, roughness: 0.35, metalness: 0.7 });
    const gondolaRedMat = new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.3, metalness: 0.5 });
    const gondolaYellowMat = new THREE.MeshStandardMaterial({ color: 0xfbc02d, roughness: 0.3, metalness: 0.5 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x80deea, roughness: 0.1, metalness: 0.8, transparent: true, opacity: 0.75 });

    // 1. Traditional Mountain Teahouse Pavilion (木造茶香觀景亭台)
    const pavilion = new THREE.Group();
    pavilion.position.set(0, 0, 0);

    // Elevated Wood Terrace
    const platform = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.4, 5.2), woodDeckMat);
    platform.position.y = 0.2;
    pavilion.add(platform);

    // 4 Corner Wooden Columns
    [[-2.8, -2.2], [2.8, -2.2], [-2.8, 2.2], [2.8, 2.2]].forEach(([cx, cz]) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 8), woodDarkMat);
      col.position.set(cx, 1.8, cz);
      pavilion.add(col);
    });

    // Sloping Ceramic Slate Roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 1.6, 4), slateTileMat);
    roof.position.y = 4.2;
    roof.rotation.y = Math.PI / 4;
    pavilion.add(roof);

    // Tea Table & Purple Clay Teapot with Cups (紫砂茶壺與品茗杯)
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.75, 0.7, 12), woodDarkMat);
    table.position.set(0, 0.65, 0);
    pavilion.add(table);

    const teapot = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.7 })
    );
    teapot.position.set(0, 1.1, 0);
    pavilion.add(teapot);

    // Steaming tea cup
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.04, 0.08, 8),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
    );
    cup.position.set(0.3, 1.05, 0.15);
    pavilion.add(cup);

    // Teahouse Sign: "貓空山頂茶坊・木柵鐵觀音"
    const teaSignTex = this.createTextTexture('貓空觀景茶坊', '#ffffff', '#2e7d32', 32, '正欉木柵鐵觀音・品茗觀星・雲海悠遊');
    const teaSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.65),
      new THREE.MeshStandardMaterial({ map: teaSignTex })
    );
    teaSign.position.set(0, 3.0, 2.62);
    pavilion.add(teaSign);
    teahouse.add(pavilion);

    // 2. Overhead Maokong Gondola Cableway Pylon (高空纜車鋼構支柱與車廂)
    const gondolaSystem = new THREE.Group();
    gondolaSystem.name = 'gondolaSystem';
    gondolaSystem.position.set(-6.5, 0, 0);

    // Lattice Steel Pylon (9m high)
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.5, 9.5, 8), steelPylonMat);
    pylon.position.y = 4.75;
    gondolaSystem.add(pylon);

    // Crossarm Beam (T-Bar)
    const crossarm = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.35, 0.45), steelPylonMat);
    crossarm.position.y = 9.2;
    gondolaSystem.add(crossarm);

    // Overhead Cable Wires
    [-2.0, 2.0].forEach(wx => {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 18.0, 6), steelPylonMat);
      cable.position.set(wx, 9.1, 0);
      cable.rotation.x = Math.PI / 2;
      gondolaSystem.add(cable);
    });

    // Suspended Gondola Cabins
    // Red Cabin
    const cabin1 = new THREE.Group();
    cabin1.position.set(-2.0, 7.2, -2.5);
    const hanger1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), steelPylonMat);
    hanger1.position.y = 0.9;
    cabin1.add(hanger1);
    const cabBody1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 1.4), gondolaRedMat);
    cabin1.add(cabBody1);
    const cabWin1 = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.45, 1.2), glassMat);
    cabWin1.position.y = 0.15;
    cabin1.add(cabWin1);
    gondolaSystem.add(cabin1);

    // Yellow Cabin
    const cabin2 = new THREE.Group();
    cabin2.position.set(2.0, 7.2, 3.2);
    const hanger2 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), steelPylonMat);
    hanger2.position.y = 0.9;
    cabin2.add(hanger2);
    const cabBody2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 1.4), gondolaYellowMat);
    cabin2.add(cabBody2);
    const cabWin2 = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.45, 1.2), glassMat);
    cabWin2.position.y = 0.15;
    cabin2.add(cabWin2);
    gondolaSystem.add(cabin2);

    teahouse.add(gondolaSystem);
    teahouse.userData.cabin1 = cabin1;
    teahouse.userData.cabin2 = cabin2;

    return teahouse;
  }

  // 60. Sanchong Floodway Bridge Flea Market (重新橋觀光跳蚤市場與二重疏洪道跳台)
  createSanchongFloodwayBridgeMarket() {
    const market = new THREE.Group();
    market.name = 'sanchongFloodwayBridgeMarket';

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.8, metalness: 0.2 });
    const blueTarpMat = new THREE.MeshStandardMaterial({ color: 0x1976d2, roughness: 0.7, metalness: 0.1 });
    const orangeTarpMat = new THREE.MeshStandardMaterial({ color: 0xf57c00, roughness: 0.7, metalness: 0.1 });
    const woodTableMat = new THREE.MeshStandardMaterial({ color: 0xa1887f, roughness: 0.8, metalness: 0.1 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, roughness: 0.35, metalness: 0.7 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x455a64, roughness: 0.4, metalness: 0.6 });

    // Massive Concrete Bridge Pier Column (重新橋橋墩)
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 8.5, 3.2), concreteMat);
    pier.position.set(0, 4.25, 0);
    market.add(pier);

    // Flea Market Canvas Bazaar Awnings (遮雨棚市集)
    [-3.8, 3.8].forEach((mx, idx) => {
      const stall = new THREE.Group();
      stall.position.set(mx, 0, 0);

      // Striped Tarp Awning
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 0.12, 2.4),
        idx === 0 ? blueTarpMat : orangeTarpMat
      );
      awning.position.set(0, 2.2, 0);
      awning.rotation.x = 0.08;
      stall.add(awning);

      // Wooden Display Table
      const table = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.75, 1.8), woodTableMat);
      table.position.set(0, 0.4, 0);
      stall.add(table);

      // Antique Flea Market Relics (復古收音機、老鐘錶、老相機)
      const radio = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.3, 0.25), woodTableMat);
      radio.position.set(-0.6, 0.92, 0);
      stall.add(radio);

      const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 10), brassMat);
      clock.position.set(0.4, 0.95, 0);
      stall.add(clock);

      market.add(stall);
    });

    // Vintage Taiwanese Utility Bicycle with Basket (古早阿公武車鐵馬)
    const bike = new THREE.Group();
    bike.name = 'vintageBike';
    bike.position.set(0, 0, 2.8);

    // Bike Frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 1.2), steelMat);
    frame.position.set(0, 0.55, 0);
    bike.add(frame);

    // Wheels
    [-0.6, 0.6].forEach(wz => {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 14), steelMat);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(0, 0.35, wz);
      bike.add(wheel);
    });

    // Handlebars & Vintage Chrome Bell
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.08), steelMat);
    handle.position.set(0, 0.95, 0.55);
    bike.add(handle);

    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), brassMat);
    bell.position.set(0.2, 1.0, 0.55);
    bike.add(bell);

    market.add(bike);
    market.userData.vintageBike = bike;

    // Market Signboard
    const signTex = this.createTextTexture('重新橋觀光跳蚤市場', '#ffffff', '#e65100', 32, '萬件古董・二手珍寶・尋寶奇遇・河濱散策');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.7),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(0, 3.2, 1.62);
    market.add(sign);

    return market;
  }

  // 61. Taipei Music Center Crystalline Polyhedron Shell (台北流行音樂中心幾何晶體館與等化器霓虹燈)
  createTaipeiMusicCenter() {
    const tmc = new THREE.Group();
    tmc.name = 'taipeiMusicCenter';

    const crystalShellMat = new THREE.MeshStandardMaterial({
      color: 0x1e272e,
      roughness: 0.15,
      metalness: 0.88,
      flatShading: true
    });
    const glassCyanMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      roughness: 0.1,
      metalness: 0.9,
      emissive: 0x00b0ff,
      emissiveIntensity: 0.45
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x485460, roughness: 0.4, metalness: 0.7 });

    // 1. Faceted Polygonal Concert Hall Main Shell (幾何折面晶體主場館 14m tall)
    const shellGroup = new THREE.Group();
    shellGroup.position.set(0, 0, 0);

    const baseHall = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 9.2, 5.0, 7), crystalShellMat);
    baseHall.position.y = 2.5;
    shellGroup.add(baseHall);

    const midCrystal = new THREE.Mesh(new THREE.ConeGeometry(8.2, 6.5, 7), crystalShellMat);
    midCrystal.position.y = 7.5;
    midCrystal.rotation.y = Math.PI / 7;
    shellGroup.add(midCrystal);

    const roofSpire = new THREE.Mesh(new THREE.ConeGeometry(4.5, 3.8, 5), glassCyanMat);
    roofSpire.position.y = 11.8;
    shellGroup.add(roofSpire);

    tmc.add(shellGroup);

    // 2. Facade Dynamic LED Soundwave Equalizer Bars (動態音波等化器燈柱)
    const equalizerBars = new THREE.Group();
    equalizerBars.name = 'equalizerBars';
    equalizerBars.position.set(0, 3.0, 7.8);

    const barColors = [0xff007f, 0x00e5ff, 0xffd600, 0x00e676, 0x7c4dff];
    for (let i = -4; i <= 4; i++) {
      const height = 1.2 + Math.abs(Math.sin(i * 0.8)) * 2.2;
      const barMat = new THREE.MeshStandardMaterial({
        color: barColors[Math.abs(i) % barColors.length],
        emissive: barColors[Math.abs(i) % barColors.length],
        emissiveIntensity: 1.8
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.35, height, 0.18), barMat);
      bar.position.set(i * 0.7, height / 2, 0);
      equalizerBars.add(bar);
    }
    tmc.add(equalizerBars);
    tmc.userData.equalizerBars = equalizerBars;

    // 3. Outdoor Stage Amphitheater & Spotlight Truss
    const stage = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 0.6, 12), steelMat);
    stage.position.set(0, 0.3, 11.5);
    tmc.add(stage);

    const trussBeam = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.25, 0.25), steelMat);
    trussBeam.position.set(0, 4.2, 11.5);
    tmc.add(trussBeam);

    // TMC Signboard
    const signTex = this.createTextTexture('台北流行音樂中心', '#ffffff', '#263238', 34, 'TAIPEI MUSIC CENTER・搖滾巨星殿堂・戶外音樂祭');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 0.85),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(0, 1.2, 13.8);
    tmc.add(sign);

    return tmc;
  }

  // 62. Taipei Zoo Plaza & Giant Formosan Black Bear Monument (台北市立動物園廣場與台灣黑熊巨像)
  createTaipeiZooPlaza() {
    const zoo = new THREE.Group();
    zoo.name = 'taipeiZooPlaza';

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.85, metalness: 0.1 });
    const bearFurMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9, metalness: 0.05 });
    const whiteCrescentMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.35 });
    const gateRedMat = new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.5, metalness: 0.2 });
    const trainZebraMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.3 });

    // 1. Monumental Formosan Black Bear Sculpture (台灣黑熊石造基座與胸前金黃V字標記)
    const bearGroup = new THREE.Group();
    bearGroup.name = 'formosanBear';
    bearGroup.position.set(0, 0, 0);

    // Stone Pedestal
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.2, 3.6), stoneMat);
    pedestal.position.y = 0.6;
    bearGroup.add(pedestal);

    // Bear Torso
    const torso = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 10), bearFurMat);
    torso.scale.set(1.1, 1.45, 1.0);
    torso.position.set(0, 2.8, 0);
    bearGroup.add(torso);

    // Iconic White V-Crescent Emblem on Chest (胸前標誌性白V月牙斑)
    const crescentV = new THREE.Mesh(
      new THREE.TorusGeometry(0.65, 0.14, 8, 10, Math.PI * 0.85),
      whiteCrescentMat
    );
    crescentV.position.set(0, 2.9, 1.15);
    crescentV.rotation.z = Math.PI * 0.58;
    bearGroup.add(crescentV);

    // Bear Head & Ears
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 10), bearFurMat);
    head.position.set(0, 4.4, 0.25);
    bearGroup.add(head);

    [-0.55, 0.55].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), bearFurMat);
      ear.position.set(ex, 4.95, 0.15);
      bearGroup.add(ear);
    });

    // Snout
    const snout = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.35, 0.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x424242, roughness: 0.7 })
    );
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 4.25, 0.95);
    bearGroup.add(snout);

    zoo.add(bearGroup);
    zoo.userData.formosanBear = bearGroup;

    // 2. Zoo Grand Entrance Ticket Arches (動物園入口迎賓大牌坊)
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, -5.5);

    [-4.5, 4.5].forEach(gx => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.5, 0.8), gateRedMat);
      col.position.set(gx, 2.25, 0);
      gateGroup.add(col);
    });

    const beam = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.65, 1.0), gateRedMat);
    beam.position.set(0, 4.6, 0);
    gateGroup.add(beam);

    const zooSignTex = this.createTextTexture('台北市立動物園', '#ffffff', '#2e7d32', 36, 'TAIPEI ZOO・保育生態・穿山甲・大貓熊・台灣黑熊');
    const zooSign = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 0.95),
      new THREE.MeshStandardMaterial({ map: zooSignTex })
    );
    zooSign.position.set(0, 3.8, 0.52);
    gateGroup.add(zooSign);
    zoo.add(gateGroup);

    // 3. Cute Zoo Shuttle Mini-Train Engine (斑馬彩繪遊園小火車)
    const train = new THREE.Group();
    train.name = 'zooTrain';
    train.position.set(5.2, 0, 1.5);

    const engine = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 3.2), trainZebraMat);
    engine.position.y = 0.8;
    train.add(engine);

    const chimney = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x212121 })
    );
    chimney.position.set(0, 1.6, 1.0);
    train.add(chimney);

    [-0.85, 0.85].forEach(tx => {
      [-1.0, 1.0].forEach(tz => {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.28, 0.12, 10),
          new THREE.MeshStandardMaterial({ color: 0x37474f })
        );
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(tx, 0.28, tz);
        train.add(wheel);
      });
    });

    zoo.add(train);
    zoo.userData.zooTrain = train;

    return zoo;
  }

  // 63. Erchong Floodway Metropolitan Park & Rainbow Spiral Jump Ramp (新北大都會親水公園與彩虹極限跳台)
  createErchongFloodwayPark() {
    const park = new THREE.Group();
    park.name = 'erchongFloodwayPark';

    const grassMat = new THREE.MeshStandardMaterial({ color: 0x66bb6a, roughness: 0.9, metalness: 0.05 });
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0288d1,
      roughness: 0.1,
      metalness: 0.8,
      transparent: true,
      opacity: 0.82
    });
    const duckYellowMat = new THREE.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.35, metalness: 0.1 });
    const duckOrangeMat = new THREE.MeshStandardMaterial({ color: 0xff6d00, roughness: 0.4, metalness: 0.1 });
    const whiteSteelMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.3, metalness: 0.7 });

    // 1. Grassy Levee Earth Slope & Extreme Rainbow Jump Ramp (疏洪道高聳綠堤與彩虹跳台)
    const leveeMound = new THREE.Mesh(new THREE.BoxGeometry(16.0, 1.4, 8.0), grassMat);
    leveeMound.position.set(0, 0.7, 0);
    park.add(leveeMound);

    // Rainbow Stunt Launch Ramp
    const rainbowRamp = new THREE.Group();
    rainbowRamp.name = 'rainbowRamp';
    rainbowRamp.position.set(0, 0, 4.5);

    const rainbowColors = [0xff1744, 0xff9100, 0xffea00, 0x00e676, 0x2979ff];
    rainbowColors.forEach((color, idx) => {
      const segment = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 0.35 + idx * 0.25, 4.0),
        new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.4 })
      );
      segment.position.set(-2.4 + idx * 1.2, (0.35 + idx * 0.25) / 2, 0);
      rainbowRamp.add(segment);
    });
    park.add(rainbowRamp);
    park.userData.rainbowRamp = rainbowRamp;

    // 2. Retention Mirror Lagoon with Giant Floating Yellow Duck (親水滯洪池與巨型黃色小鴨)
    const lagoon = new THREE.Mesh(new THREE.PlaneGeometry(15.0, 9.0), waterMat);
    lagoon.rotation.x = -Math.PI / 2;
    lagoon.position.set(0, 0.06, -7.5);
    park.add(lagoon);

    const rubberDuck = new THREE.Group();
    rubberDuck.name = 'rubberDuck';
    rubberDuck.position.set(0, 0.6, -7.5);

    const duckBody = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 10), duckYellowMat);
    duckBody.scale.set(1.2, 0.9, 1.4);
    rubberDuck.add(duckBody);

    const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 10), duckYellowMat);
    duckHead.position.set(0, 1.05, 0.8);
    rubberDuck.add(duckHead);

    const duckBeak = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.5, 8), duckOrangeMat);
    duckBeak.rotation.x = Math.PI / 2;
    duckBeak.position.set(0, 0.95, 1.55);
    rubberDuck.add(duckBeak);

    park.add(rubberDuck);
    park.userData.rubberDuck = rubberDuck;

    // 3. River Breeze Green Wind Turbine (河濱微風發電風車 11m tall)
    const turbine = new THREE.Group();
    turbine.name = 'windTurbine';
    turbine.position.set(-6.5, 0, -2.0);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 10.5, 8), whiteSteelMat);
    pole.position.y = 5.25;
    turbine.add(pole);

    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.2, 8), whiteSteelMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(0, 10.5, 0);
    turbine.add(nacelle);

    // 3 Spinning Rotor Blades
    const rotor = new THREE.Group();
    rotor.position.set(0, 10.5, 0.65);
    for (let r = 0; r < 3; r++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.8, 0.05), whiteSteelMat);
      blade.position.y = 1.9;
      blade.rotation.z = (r * Math.PI * 2) / 3;
      rotor.add(blade);
    }
    turbine.add(rotor);
    turbine.userData.rotor = rotor;
    park.add(turbine);
    park.userData.windTurbine = turbine;

    // Park Welcoming Signboard
    const parkSignTex = this.createTextTexture('新北大都會親水公園', '#ffffff', '#1b5e20', 32, '二重疏洪道・彩虹極限跳台・水漾婚禮步道・微風滑草');
    const parkSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 0.8),
      new THREE.MeshStandardMaterial({ map: parkSignTex })
    );
    parkSign.position.set(0, 1.8, 7.2);
    park.add(parkSign);

    return park;
  }

  // 64. Nangang Software & High-Tech Park (南港軟體經貿園區與自動配送無人車)
  createNangangSoftwarePark() {
    const park = new THREE.Group();
    park.name = 'nangangSoftwarePark';

    const glassTowerMat = new THREE.MeshStandardMaterial({
      color: 0x00838f,
      roughness: 0.12,
      metalness: 0.88,
      transparent: true,
      opacity: 0.92
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.35, metalness: 0.75 });
    const solarMat = new THREE.MeshStandardMaterial({ color: 0x0d47a1, roughness: 0.2, metalness: 0.9 });
    const droneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.5 });
    const lidarMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.2, metalness: 0.8 });

    // 1. High-Tech Twin Glass Curtain Office Towers (16m high skyscrapers)
    [-3.8, 3.8].forEach((tx, idx) => {
      const tower = new THREE.Group();
      tower.position.set(tx, 0, -2.5);

      const core = new THREE.Mesh(new THREE.BoxGeometry(5.2, 16.0, 5.2), glassTowerMat);
      core.position.y = 8.0;
      tower.add(core);

      // Aluminum Facade Framing Ribs
      for (let fy = 2.0; fy <= 15.0; fy += 2.5) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(5.35, 0.18, 5.35), frameMat);
        band.position.y = fy;
        tower.add(band);
      }

      // Roof cooling units & telecommunication dishes
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.2, 0.4, 8), frameMat);
      dish.position.set(0, 16.4, 0);
      tower.add(dish);

      park.add(tower);
    });

    // 2. Semiconductor Silicon Solar Tree Canopy (六角矽晶太陽能科技樹)
    const solarTree = new THREE.Group();
    solarTree.position.set(0, 0, 3.2);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 4.2, 8), frameMat);
    trunk.position.y = 2.1;
    solarTree.add(trunk);

    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.5, 0.15, 6), solarMat);
    canopy.position.y = 4.2;
    canopy.rotation.x = 0.15;
    solarTree.add(canopy);
    park.add(solarTree);

    // 3. Autonomous AI Delivery Drone Rover (園區自動導航配送機器人)
    const rover = new THREE.Group();
    rover.name = 'deliveryDrone';
    rover.position.set(2.8, 0, 4.5);

    // Chassis Box
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.65, 1.2), droneMat);
    chassis.position.y = 0.45;
    rover.add(chassis);

    // 4 Rover Wheels
    [-0.5, 0.5].forEach(wx => {
      [-0.45, 0.45].forEach(wz => {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.16, 0.1, 10),
          new THREE.MeshStandardMaterial({ color: 0x263238 })
        );
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.16, wz);
        rover.add(wheel);
      });
    });

    // Spinning Top LIDAR Sensor Puck
    const lidar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 10), lidarMat);
    lidar.position.set(0, 0.85, 0.35);
    rover.add(lidar);
    rover.userData.lidarPuck = lidar;

    // LED Headlamp
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.08, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 2.0 })
    );
    lamp.position.set(0, 0.5, 0.62);
    rover.add(lamp);

    park.add(rover);
    park.userData.deliveryDrone = rover;
    park.userData.lidarPuck = lidar;

    // Tech Park Monolith Signboard
    const techSignTex = this.createTextTexture('南港軟體經貿園區', '#ffffff', '#004d40', 32, 'NANGANG SOFTWARE PARK・人工智慧・先進半導體・創新研發');
    const techSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 0.75),
      new THREE.MeshStandardMaterial({ map: techSignTex })
    );
    techSign.position.set(0, 2.8, 1.5);
    park.add(techSign);

    return park;
  }

  // 65. Taiwanese Double-Decker Sightseeing Tour Bus (台灣高層雙層豪華遊覽車 / 巨型野雞車)
  createTourBus() {
    const bus = new THREE.Group();
    bus.name = 'tourBus';

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.45 });
    const tintGlassMat = new THREE.MeshStandardMaterial({
      color: 0x1a237e,
      roughness: 0.1,
      metalness: 0.9,
      transparent: true,
      opacity: 0.88
    });
    const stripeMagenta = new THREE.MeshStandardMaterial({ color: 0xe91e63, roughness: 0.3, metalness: 0.2 });
    const stripeCyan = new THREE.MeshStandardMaterial({ color: 0x00e5ff, roughness: 0.3, metalness: 0.4 });
    const stripeGold = new THREE.MeshStandardMaterial({ color: 0xffd600, roughness: 0.3, metalness: 0.6 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.1, metalness: 0.95 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.9, metalness: 0.1 });

    // 1. Aerodynamic High-Deck Coach Hull (11.2m long x 2.6m wide x 3.5m high)
    const lowerChassis = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 11.2), bodyMat);
    lowerChassis.position.y = 1.0;
    bus.add(lowerChassis);

    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.8, 10.8), tintGlassMat);
    upperDeck.position.y = 2.6;
    bus.add(upperDeck);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 11.0), bodyMat);
    roof.position.y = 3.65;
    bus.add(roof);

    // Front Windshield Sloping Brow
    const brow = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.45, 0.8), bodyMat);
    brow.position.set(0, 3.45, 5.2);
    bus.add(brow);

    // Dynamic Taiwanese Tour Bus Mural Swooshes (車側炫彩飛鷹奔騰彩繪)
    [-1.31, 1.31].forEach(sx => {
      const swoosh1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.35, 8.5), stripeMagenta);
      swoosh1.position.set(sx, 1.3, 0);
      bus.add(swoosh1);

      const swoosh2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.25, 7.5), stripeCyan);
      swoosh2.position.set(sx, 1.05, 0.4);
      bus.add(swoosh2);

      const swoosh3 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 6.5), stripeGold);
      swoosh3.position.set(sx, 0.85, 0.8);
      bus.add(swoosh3);
    });

    // Front LED Destination Matrix Marquee
    const destTex = this.createTextTexture('台北 ⇌ 日月潭 豪華特快', '#ffeb3b', '#000000', 30, '尊榮頭等艙・氣壓懸吊・全車KTV音響');
    const destSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.42),
      new THREE.MeshStandardMaterial({ map: destTex, emissive: 0xffeb3b, emissiveIntensity: 0.3 })
    );
    destSign.position.set(0, 3.2, 5.56);
    bus.add(destSign);

    // Front Headlamps & Chrome Grille
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 0.1), chromeMat);
    grille.position.set(0, 0.65, 5.61);
    bus.add(grille);

    [-0.95, 0.95].forEach(hx => {
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 0.2, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2.2 })
      );
      lamp.position.set(hx, 0.75, 5.61);
      bus.add(lamp);
    });

    // Rear Dual Exhaust Pipes & Brake Lamps
    [-0.9, 0.9].forEach(rx => {
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.35, 8), chromeMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(rx, 0.35, -5.65);
      bus.add(exhaust);

      const tail = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 0.25, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 1.8 })
      );
      tail.position.set(rx, 1.2, -5.61);
      bus.add(tail);
    });

    // 6 Heavy Coach Wheels with Chrome Hubcaps
    const wheels = [];
    const wheelPositions = [
      [-1.25, 0.48, 3.8], [1.25, 0.48, 3.8],    // Front steering axle
      [-1.25, 0.48, -2.8], [1.25, 0.48, -2.8],  // Rear drive axle 1
      [-1.25, 0.48, -4.2], [1.25, 0.48, -4.2]   // Rear tag axle 2
    ];
    wheelPositions.forEach(([wx, wy, wz]) => {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(wx, wy, wz);

      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.32, 14), rubberMat);
      tire.rotation.z = Math.PI / 2;
      wheelGroup.add(tire);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.34, 10), chromeMat);
      hub.rotation.z = Math.PI / 2;
      wheelGroup.add(hub);

      bus.add(wheelGroup);
      wheels.push(wheelGroup);
    });
    bus.userData.wheels = wheels;

    // Roof Air-Conditioner Pods
    const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.32, 3.2), chromeMat);
    acPod.position.set(0, 3.95, 0);
    bus.add(acPod);

    return bus;
  }

  // 66. Mobile "Fa-Cai" Food Truck (行動發財車・古早味土窯雞與香腸小吃)
  createFaCaiTruck() {
    const truck = new THREE.Group();
    truck.name = 'faCaiTruck';

    const blueCabMat = new THREE.MeshStandardMaterial({ color: 0x1976d2, roughness: 0.4, metalness: 0.4 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x90caf9, roughness: 0.1, metalness: 0.8, transparent: true, opacity: 0.8 });
    const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xcfd8dc, roughness: 0.2, metalness: 0.85 });
    const tarpMat = new THREE.MeshStandardMaterial({ color: 0xf57c00, roughness: 0.8, metalness: 0.1 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8, metalness: 0.1 });
    const chickenRoastMat = new THREE.MeshStandardMaterial({ color: 0xc67100, roughness: 0.7, metalness: 0.15 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x455a64, roughness: 0.5, metalness: 0.6 });

    // 1. Blue Utility Truck Cab (4.0m long total)
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.3, 1.4), blueCabMat);
    cab.position.set(0, 1.05, 1.25);
    truck.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.65, 0.1), glassMat);
    windshield.position.set(0, 1.35, 1.96);
    windshield.rotation.x = -0.15;
    truck.add(windshield);

    // 2. Open Bed with Gull-Wing Folded Canopy Awning
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.3, 2.5), woodMat);
    bed.position.set(0, 0.65, -0.7);
    truck.add(bed);

    // Orange Striped Awning Eaves
    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 2.6), tarpMat);
    awning.position.set(0, 2.2, -0.7);
    awning.rotation.x = 0.06;
    truck.add(awning);

    // 3. Hot Savory Steamer Drum Pot (熱氣蒸騰大鐵桶)
    const steamer = new THREE.Group();
    steamer.name = 'steamerPot';
    steamer.position.set(-0.45, 1.15, -0.6);

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.7, 12), stainlessMat);
    steamer.add(drum);

    const lid = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.2, 12), stainlessMat);
    lid.position.y = 0.45;
    steamer.add(lid);
    truck.add(steamer);
    truck.userData.steamerPot = steamer;

    // Chopping board & Golden Roast Chickens
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.8), woodMat);
    board.position.set(0.4, 0.85, -0.5);
    truck.add(board);

    [-0.15, 0.15].forEach(cz => {
      const chicken = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), chickenRoastMat);
      chicken.scale.set(1.0, 0.7, 1.3);
      chicken.position.set(0.4, 0.98, -0.5 + cz);
      truck.add(chicken);
    });

    // 4. Dual Loudspeaker Megaphone Horns on Cab Roof (車頂大聲公喇叭)
    const megaphone = new THREE.Group();
    megaphone.name = 'megaphone';
    megaphone.position.set(0, 1.85, 1.2);

    [-0.35, 0.35].forEach((hx, idx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 8), hornMat);
      horn.rotation.x = Math.PI / 2;
      horn.rotation.y = idx === 0 ? -0.2 : 0.2;
      horn.position.set(hx, 0, 0);
      megaphone.add(horn);
    });
    truck.add(megaphone);
    truck.userData.megaphone = megaphone;

    // Hanging Incandescent Warm Bulb
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xffeb3b, emissive: 0xffeb3b, emissiveIntensity: 2.5 })
    );
    bulb.position.set(0, 2.05, -0.6);
    truck.add(bulb);

    // Traditional Food Truck Signboard: "古早味 正宗土窯雞"
    const signTex = this.createTextTexture('古早味 正宗土窯雞', '#ffffff', '#d32f2f', 32, '四物仔雞・燒酒雞・蒜頭雞・香腸米腸');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.45),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(0, 1.8, -2.01);
    truck.add(sign);

    return truck;
  }

  // 67. Guan Jiang Shou Temple Fair Divine Guardians (全台廟會官將首出巡護法隊)
  createGuanJiangShouEnsemble() {
    const ensemble = new THREE.Group();
    ensemble.name = 'guanJiangShouEnsemble';

    const stoneBaseMat = new THREE.MeshStandardMaterial({ color: 0x546e7a, roughness: 0.8, metalness: 0.2 });
    const robesGreenMat = new THREE.MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.4, metalness: 0.5 });
    const robesRedMat = new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.4, metalness: 0.5 });
    const robesBlueMat = new THREE.MeshStandardMaterial({ color: 0x0d47a1, roughness: 0.4, metalness: 0.5 });
    const goldOrnamentMat = new THREE.MeshStandardMaterial({ color: 0xffd700, roughness: 0.25, metalness: 0.85 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcfd8dc, roughness: 0.2, metalness: 0.9 });
    const featherMat = new THREE.MeshStandardMaterial({ color: 0x00b0ff, roughness: 0.6, metalness: 0.2 });

    // Ceremonial Stone Plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.35, 3.2), stoneBaseMat);
    plinth.position.y = 0.175;
    ensemble.add(plinth);

    // Helper to create a ceremonial general figure
    const createGeneral = (x, z, robesMat, hasTrident, hasFan) => {
      const fig = new THREE.Group();
      fig.position.set(x, 0.35, z);

      // Body / Robes
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.48, 1.4, 8), robesMat);
      body.position.y = 0.7;
      fig.add(body);

      // Golden Pauldrons & Shoulder Armor
      [-0.4, 0.4].forEach(px => {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), goldOrnamentMat);
        pauldron.position.set(px, 1.35, 0);
        fig.add(pauldron);
      });

      // Fierce Tiger Face Makeup Head & Golden Crown
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xff5722, roughness: 0.6 })
      );
      head.position.y = 1.6;
      fig.add(head);

      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.35, 6), goldOrnamentMat);
      crown.position.y = 1.85;
      fig.add(crown);

      // Sweeping Pheasant Feathers (雉雞翎)
      const plume = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 1.2, 6), featherMat);
      plume.position.set(0, 2.3, -0.15);
      plume.rotation.x = -0.35;
      fig.add(plume);

      // Weapons / Sacred Paraphernalia
      if (hasTrident) {
        // Golden Three-Pronged Trident (三叉戟)
        const tridentGroup = new THREE.Group();
        tridentGroup.name = 'trident';
        tridentGroup.position.set(0.48, 0.8, 0.2);

        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.8, 6), goldOrnamentMat);
        shaft.position.y = 0.6;
        tridentGroup.add(shaft);

        const centerProng = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.45, 6), steelMat);
        centerProng.position.y = 2.15;
        tridentGroup.add(centerProng);

        [-0.14, 0.14].forEach(px => {
          const prong = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.35, 6), steelMat);
          prong.position.set(px, 1.95, 0);
          tridentGroup.add(prong);
        });
        fig.add(tridentGroup);
        ensemble.userData.trident = tridentGroup;
      }

      if (hasFan) {
        // Ceremonial Feather Fan (羽扇)
        const fanGroup = new THREE.Group();
        fanGroup.name = 'featherFan';
        fanGroup.position.set(-0.45, 1.1, 0.2);

        const fanBlade = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, 0.04), featherMat);
        fanBlade.rotation.z = 0.2;
        fanGroup.add(fanBlade);
        fig.add(fanGroup);
        ensemble.userData.featherFan = fanGroup;
      }

      return fig;
    };

    // 1. Central Commander General (中軍主將 - Green / Gold with Trident)
    const centerGen = createGeneral(0, 0.2, robesGreenMat, true, false);
    ensemble.add(centerGen);

    // 2. Left General (損將軍 - Red / Gold with Clapper)
    const leftGen = createGeneral(-1.6, -0.2, robesRedMat, false, false);
    ensemble.add(leftGen);

    // 3. Right General (增將軍 - Blue / Gold with Feather Fan)
    const rightGen = createGeneral(1.6, -0.2, robesBlueMat, false, true);
    ensemble.add(rightGen);

    // Ceremonial Dragon Banner Flags
    [-2.2, 2.2].forEach(fx => {
      const bannerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.8, 6), goldOrnamentMat);
      bannerPole.position.set(fx, 1.9, -1.0);
      ensemble.add(bannerPole);

      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.4, 0.02), robesRedMat);
      flag.position.set(fx > 0 ? fx + 0.4 : fx - 0.4, 2.8, -1.0);
      ensemble.add(flag);
    });

    // Welcome Plaque
    const plaqueTex = this.createTextTexture('敕封 官將首出巡', '#ffd700', '#1b5e20', 32, '護國佑民・威震八方・辟邪除煞・保境平安');
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 0.65),
      new THREE.MeshStandardMaterial({ map: plaqueTex })
    );
    plaque.position.set(0, 0.8, 1.61);
    ensemble.add(plaque);

    return ensemble;
  }

  // 68. Taiwan High-Speed Rail 700T Viaduct & Bullet Train (台灣高鐵 700T 高架橋與流線型子彈列車)
  createThsrViaductSystem() {
    const viaduct = new THREE.Group();
    viaduct.name = 'thsrViaductSystem';

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xb0bec5, roughness: 0.8, metalness: 0.2 });
    const barrierMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.7, metalness: 0.25 });
    const catenaryMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.4, metalness: 0.7 });
    const trainWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.2, metalness: 0.5 });
    const trainOrangeMat = new THREE.MeshStandardMaterial({ color: 0xff6f00, roughness: 0.3, metalness: 0.4 });
    const trainBlackMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.2, metalness: 0.8 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcfd8dc, roughness: 0.2, metalness: 0.9 });

    // 1. Concrete Viaduct Deck & Heavy Support Piers (11.5m elevated clearance)
    [-35.0, -12.0, 12.0, 35.0].forEach(px => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 11.5, 2.4), concreteMat);
      pier.position.set(px, 5.75, 0);
      viaduct.add(pier);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.8, 6.4), concreteMat);
      cap.position.set(px, 11.5, 0);
      viaduct.add(cap);
    });

    // Viaduct Deck Slab (85m long x 6.2m wide)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(85.0, 1.2, 6.2), concreteMat);
    deck.position.set(0, 12.1, 0);
    viaduct.add(deck);

    // Aerodynamic Sound Barrier Walls
    [-3.05, 3.05].forEach(wz => {
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(85.0, 1.4, 0.15), barrierMat);
      barrier.position.set(0, 13.2, wz);
      viaduct.add(barrier);

      // Catenary Mast Poles (電車線支架)
      for (let cx = -36.0; cx <= 36.0; cx += 18.0) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.5, 8), catenaryMat);
        pole.position.set(cx, 14.5, wz);
        viaduct.add(pole);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.8), catenaryMat);
        arm.position.set(cx, 16.5, wz > 0 ? wz - 1.4 : wz + 1.4);
        viaduct.add(arm);
      }
    });

    // 2. High-Speed 700T Streamlined Bullet Train (台灣高鐵 700T 列車編組)
    const trainGroup = new THREE.Group();
    trainGroup.name = 'thsrTrain';
    trainGroup.position.set(0, 13.6, 0);

    // Lead Car with Iconic 700T Aerodynamic Beak Nose (車頭鴨嘴流線鼻錐)
    const leadCar = new THREE.Group();
    leadCar.position.set(12.0, 0, 0);

    const leadBody = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.4, 2.8), trainWhiteMat);
    leadCar.add(leadBody);

    const noseCone = new THREE.Mesh(new THREE.ConeGeometry(1.35, 4.2, 10), trainWhiteMat);
    noseCone.rotation.z = -Math.PI / 2;
    noseCone.position.set(5.8, 0, 0);
    leadCar.add(noseCone);

    // THSR Orange Sweeping Livery Chevron
    const orangeStripe = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.45, 2.85), trainOrangeMat);
    orangeStripe.position.y = -0.3;
    leadCar.add(orangeStripe);

    // Tinted Window Ribbon
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.45, 2.88), trainBlackMat);
    winBand.position.y = 0.35;
    leadCar.add(winBand);
    trainGroup.add(leadCar);

    // Middle Coach Car (中間客車)
    const midCar = new THREE.Group();
    midCar.position.set(0, 0, 0);

    const midBody = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.4, 2.8), trainWhiteMat);
    midCar.add(midBody);

    const midOrange = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.45, 2.85), trainOrangeMat);
    midOrange.position.y = -0.3;
    midCar.add(midOrange);

    const midWin = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.45, 2.88), trainBlackMat);
    midWin.position.y = 0.35;
    midCar.add(midWin);

    // Single-Arm High-Speed Pantograph (單臂菱形集電弓)
    const panto = new THREE.Group();
    panto.name = 'pantograph';
    panto.position.set(0, 1.45, 0);

    const pArm1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.08), steelMat);
    pArm1.position.set(-0.25, 0.25, 0);
    pArm1.rotation.z = -0.45;
    panto.add(pArm1);

    const pArm2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.08), steelMat);
    pArm2.position.set(0.15, 0.55, 0);
    pArm2.rotation.z = 0.45;
    panto.add(pArm2);

    const pShoe = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 1.8), steelMat);
    pShoe.position.set(0, 0.8, 0);
    panto.add(pShoe);
    midCar.add(panto);
    trainGroup.add(midCar);

    // Rear End Car (車尾駕駛車)
    const rearCar = new THREE.Group();
    rearCar.position.set(-12.0, 0, 0);

    const rearBody = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.4, 2.8), trainWhiteMat);
    rearCar.add(rearBody);

    const rearNose = new THREE.Mesh(new THREE.ConeGeometry(1.35, 4.2, 10), trainWhiteMat);
    rearNose.rotation.z = Math.PI / 2;
    rearNose.position.set(-5.8, 0, 0);
    rearCar.add(rearNose);

    const rearOrange = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.45, 2.85), trainOrangeMat);
    rearOrange.position.y = -0.3;
    rearCar.add(rearOrange);

    const rearWin = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.45, 2.88), trainBlackMat);
    rearWin.position.y = 0.35;
    rearCar.add(rearWin);
    trainGroup.add(rearCar);

    viaduct.add(trainGroup);
    viaduct.userData.thsrTrain = trainGroup;

    return viaduct;
  }

  // 69. YouBike 2.0 Smart Bicycle Rental Dock Station (YouBike 2.0 微笑單車站與智慧車柱)
  createYoubikeStation() {
    const station = new THREE.Group();
    station.name = 'youbikeStation';

    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffd600, roughness: 0.3, metalness: 0.3 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.4 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.4, metalness: 0.6 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.9 });
    const ledGreenMat = new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 2.2 });

    // Solar Kiosk Terminal (太陽能智慧查詢機台)
    const kiosk = new THREE.Group();
    kiosk.position.set(-4.2, 0, 0);

    const kBase = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.1, 0.6), pillarMat);
    kBase.position.y = 1.05;
    kiosk.add(kBase);

    const kSolar = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.08, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x0d47a1, roughness: 0.2, metalness: 0.9 })
    );
    kSolar.position.set(0, 2.2, 0);
    kSolar.rotation.x = 0.2;
    kiosk.add(kSolar);

    const kScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 0.6 })
    );
    kScreen.position.set(0, 1.35, 0.31);
    kiosk.add(kScreen);
    station.add(kiosk);

    // 6 Smart Docking Pillars & Docked Bicycles
    const bikes = [];
    for (let i = -2; i <= 3; i++) {
      const dock = new THREE.Group();
      dock.position.set(i * 1.3, 0, 0);

      // Smart Lock Pillar with Green Status LED
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.95, 8), pillarMat);
      pillar.position.y = 0.48;
      dock.add(pillar);

      const led = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), ledGreenMat);
      led.position.set(0, 0.95, 0.07);
      dock.add(led);

      // Docked YouBike 2.0 (skip 1 for rental gap)
      if (i !== 1) {
        const bike = new THREE.Group();
        bike.position.set(0, 0, 0.45);

        // Frame: Yellow Step-Through Curve
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.85), yellowMat);
        frame.position.y = 0.45;
        bike.add(frame);

        // White Front Fork
        const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6), whiteMat);
        fork.position.set(0, 0.42, 0.4);
        bike.add(fork);

        // Wheels
        [-0.45, 0.45].forEach(wz => {
          const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 12), rubberMat);
          wheel.rotation.y = Math.PI / 2;
          wheel.position.set(0, 0.24, wz);
          bike.add(wheel);
        });

        // Front Wire Basket
        const basket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.24), whiteMat);
        basket.position.set(0, 0.65, 0.45);
        bike.add(basket);

        dock.add(bike);
        bikes.push(bike);
      }
      station.add(dock);
    }
    station.userData.bikes = bikes;

    // Signboard: "YouBike 2.0 臺北公共自行車"
    const signTex = this.createTextTexture('YouBike 2.0 微笑單車', '#ffffff', '#ffd600', 32, '綠能低碳・便利接駁・隨騎隨還');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.55),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    sign.position.set(0, 1.8, -0.45);
    station.add(sign);

    return station;
  }

  // 70. 24-Hour Neon Claw Machine Arcade (24H 無人夾娃娃機旗艦店)
  createClawMachineArcade() {
    const arcade = new THREE.Group();
    arcade.name = 'clawMachineArcade';

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.8, metalness: 0.2 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x80deea,
      roughness: 0.1,
      metalness: 0.85,
      transparent: true,
      opacity: 0.75
    });
    const neonPinkMat = new THREE.MeshStandardMaterial({ color: 0xff007f, emissive: 0xff007f, emissiveIntensity: 2.2 });
    const neonCyanMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 2.2 });
    const neonYellowMat = new THREE.MeshStandardMaterial({ color: 0xffeb3b, emissive: 0xffeb3b, emissiveIntensity: 2.0 });

    // Storefront Building Shell (8.0m wide x 3.8m high x 4.0m deep)
    const shell = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.8, 3.8), wallMat);
    shell.position.set(0, 1.9, 0);
    arcade.add(shell);

    // Glowing Top Fascia Marquee: "24H 夾娃娃旗艦店"
    const signTex = this.createTextTexture('24H 夾娃娃機旗艦店', '#ff007f', '#212121', 36, '保夾大滿貫・巨型珍珠奶茶抱枕・正版公仔');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 0.9),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xff007f, emissiveIntensity: 0.4 })
    );
    sign.position.set(0, 3.25, 1.92);
    arcade.add(sign);

    // 6 Illuminated Claw Machines inside
    const machines = [];
    const colors = [neonPinkMat, neonCyanMat, neonYellowMat];
    for (let i = -2; i <= 2; i++) {
      const machine = new THREE.Group();
      machine.position.set(i * 1.35, 0, 1.0);

      // Lower Cabinet
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 0.9), colors[Math.abs(i) % colors.length]);
      cabinet.position.y = 0.45;
      machine.add(cabinet);

      // Glass Prize Display Box
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.0, 0.85), glassMat);
      glass.position.y = 1.4;
      machine.add(glass);

      // Roof Canopy
      const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.25, 0.9), colors[Math.abs(i) % colors.length]);
      topCap.position.y = 2.0;
      machine.add(topCap);

      // Cute Plush Doll Prize inside
      const plush = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xffab91, roughness: 0.9 })
      );
      plush.position.set(0, 1.1, 0);
      machine.add(plush);

      arcade.add(machine);
      machines.push(machine);
    }
    arcade.userData.machines = machines;

    return arcade;
  }

  // 71. Taiwan Freeway / Expressway eTag Electronic Toll Collection Gantry (eTag 高速公路電子收費門架)
  createEtagGantry() {
    const gantry = new THREE.Group();
    gantry.name = 'etagGantry';

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.35, metalness: 0.8 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.8 });
    const hazardYellowMat = new THREE.MeshStandardMaterial({ color: 0xffd600, roughness: 0.4 });
    const hazardBlackMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.7 });
    const laserMat = new THREE.MeshStandardMaterial({
      color: 0x00e676,
      emissive: 0x00e676,
      emissiveIntensity: 1.6,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide
    });
    const ledGreenMat = new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 2.5 });
    const camRedMat = new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 2.0 });

    // Concrete Base Crash Barriers with Hazard Bands (防撞水泥墩)
    [-7.2, 7.2].forEach(x => {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 1.4, 12), concreteMat);
      pier.position.set(x, 0.7, 0);
      gantry.add(pier);

      // Hazard warning stripes
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.57, 0.35, 12), hazardYellowMat);
      stripe.position.set(x, 0.7, 0);
      gantry.add(stripe);

      // Steel Vertical Tower Columns (高強度鋼構立柱)
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 0.45), steelMat);
      col.position.set(x, 4.2, 0);
      gantry.add(col);
    });

    // Horizontal Space-Truss Crossbeam (15.4m wide x 1.0m high x 1.0m deep)
    const beamTop = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.12, 1.0), steelMat);
    beamTop.position.set(0, 7.2, 0);
    const beamBottom = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.12, 1.0), steelMat);
    beamBottom.position.set(0, 6.2, 0);
    gantry.add(beamTop, beamBottom);

    // Diagonal lattice struts
    for (let x = -6.8; x <= 6.8; x += 1.4) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), steelMat);
      strut.position.set(x, 6.7, 0);
      strut.rotation.z = (Math.abs(x) % 2.8 < 1.4) ? 0.65 : -0.65;
      gantry.add(strut);
    }

    // Overhead Central Freeway Blue Sign: "ETC 電子收費系統"
    const etcSignTex = this.createTextTexture('ETC 電子收費系統', '#ffffff', '#0d47a1', 34, '小型車・大型車・機車專用車道');
    const etcSign = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 1.2),
      new THREE.MeshStandardMaterial({ map: etcSignTex, emissive: 0x0d47a1, emissiveIntensity: 0.35 })
    );
    etcSign.position.set(0, 6.7, 0.52);
    gantry.add(etcSign);

    // 4 RFID Microwave Transceivers & License Plate Cameras
    const transceivers = [];
    [-4.5, -1.5, 1.5, 4.5].forEach(x => {
      // RFID Antenna Box
      const ant = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.35), steelMat);
      ant.position.set(x, 6.0, 0.2);
      ant.rotation.x = 0.35; // angled down towards vehicles

      // Status indicator LED
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), ledGreenMat);
      led.position.set(0.22, 0.12, 0.18);
      ant.add(led);

      // Camera lens
      const cam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.15, 8), camRedMat);
      cam.rotation.x = Math.PI / 2;
      cam.position.set(-0.2, -0.08, 0.18);
      ant.add(cam);

      gantry.add(ant);
      transceivers.push(ant);
    });

    // Glowing Laser Scanning Curtain underneath
    const laserPlane = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 5.4), laserMat);
    laserPlane.position.set(0, 3.4, 0);
    gantry.add(laserPlane);

    gantry.userData = {
      transceivers,
      laserScanner: laserPlane
    };

    return gantry;
  }

  // 72. Traditional Southern Lion Dance Troupe & Plum Blossom Stepping Poles (祥獅獻瑞・醒獅團高樁採青與大堂鼓)
  createLionDanceTroupe() {
    const troupe = new THREE.Group();
    troupe.name = 'lionDanceTroupe';

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x546e7a, roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.7 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.4 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, roughness: 0.3, metalness: 0.7 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 2.0 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xffc107, roughness: 0.3, metalness: 0.85 });
    const drumSkinMat = new THREE.MeshStandardMaterial({ color: 0xfff8e1, roughness: 0.8 });

    // Granite Courtyard Base Platform (6.6m x 4.0m x 0.15m)
    const base = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.15, 4.0), stoneMat);
    base.position.y = 0.075;
    troupe.add(base);

    // 7 Plum Blossom Stepping Poles (梅花樁, heights 0.8m to 2.4m)
    const poleConfigs = [
      { x: -2.4, z: 0.5, h: 0.9 },
      { x: -1.6, z: -0.6, h: 1.3 },
      { x: -0.8, z: 0.4, h: 1.7 },
      { x: 0.0, z: -0.4, h: 2.3 }, // Apex pole for lion
      { x: 0.8, z: 0.5, h: 1.8 },
      { x: 1.6, z: -0.5, h: 1.4 },
      { x: 2.4, z: 0.4, h: 1.0 }
    ];

    poleConfigs.forEach(cfg => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, cfg.h, 10), woodMat);
      pole.position.set(cfg.x, cfg.h / 2 + 0.15, cfg.z);

      // Circular landing platform disc
      const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12), redMat);
      disk.position.set(0, cfg.h / 2, 0);
      pole.add(disk);

      troupe.add(pole);
    });

    // Southern Golden Lion Dancer on Apex Pole (醒獅)
    const lionGroup = new THREE.Group();
    lionGroup.position.set(0.0, 2.45, -0.4);

    // Lion Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.7), goldMat);
    head.position.y = 0.45;
    lionGroup.add(head);

    // Glowing Eyes
    [-0.2, 0.2].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeMat);
      eye.position.set(ex, 0.52, 0.36);
      lionGroup.add(eye);
    });

    // Golden Horn on Forehead & Mirror Crest
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 8), goldMat);
    horn.position.set(0, 0.85, 0.15);
    horn.rotation.x = -0.3;
    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 12), this.materials.chrome);
    mirror.rotation.x = Math.PI / 2;
    mirror.position.set(0, 0.65, 0.36);
    lionGroup.add(horn, mirror);

    // Fluffy Silk Body & Red Cape (龍鱗綢緞披風)
    const cape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.5, 1.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xd50000, roughness: 0.6 })
    );
    cape.position.set(0, 0.25, -0.6);
    cape.rotation.x = Math.PI / 3;
    lionGroup.add(cape);

    // Hanging Auspicious Satin Scroll (風調雨順・國泰民安)
    const scrollTex = this.createTextTexture('風調雨順', '#ffd700', '#b71c1c', 28, '國泰民安・出入平安');
    const scroll = new THREE.Mesh(
      new THREE.PlaneGeometry(0.45, 1.4),
      new THREE.MeshStandardMaterial({ map: scrollTex, side: THREE.DoubleSide })
    );
    scroll.position.set(0, -0.4, 0.42);
    lionGroup.add(scroll);

    troupe.add(lionGroup);

    // Big Ceremonial Temple War Drum (大堂鼓) & Wooden Cross-Stand
    const drumGroup = new THREE.Group();
    drumGroup.position.set(-2.2, 0.15, -1.2);

    const drumBody = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.65, 14), redMat);
    drumBody.rotation.x = Math.PI / 2;
    drumBody.position.y = 0.7;

    const drumSkinFront = new THREE.Mesh(new THREE.CircleGeometry(0.44, 14), drumSkinMat);
    drumSkinFront.position.set(0, 0, 0.33);
    drumBody.add(drumSkinFront);

    // Golden decorative rivets
    for (let r = 0; r < 8; r++) {
      const ang = (r / 8) * Math.PI * 2;
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), goldMat);
      rivet.position.set(Math.cos(ang) * 0.42, Math.sin(ang) * 0.42, 0.33);
      drumBody.add(rivet);
    }
    drumGroup.add(drumBody);

    // Wooden stand legs
    [-0.3, 0.3].forEach(dx => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), woodMat);
      leg.position.set(dx, 0.45, 0);
      leg.rotation.z = dx > 0 ? -0.2 : 0.2;
      drumGroup.add(leg);
    });
    troupe.add(drumGroup);

    // Polished Copper Gong on Rack (大銅鑼)
    const gongGroup = new THREE.Group();
    gongGroup.position.set(2.2, 0.15, -1.2);

    const gong = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16), brassMat);
    gong.rotation.x = Math.PI / 2;
    gong.position.y = 0.85;

    // Wooden rack
    const rackTop = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.08), woodMat);
    rackTop.position.y = 1.35;
    [-0.5, 0.5].forEach(gx => {
      const rPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 6), woodMat);
      rPole.position.set(gx, 0.65, 0);
      gongGroup.add(rPole);
    });
    gongGroup.add(gong, rackTop);
    troupe.add(gongGroup);

    troupe.userData = {
      lionDancer: lionGroup,
      drum: drumGroup,
      gong: gongGroup
    };

    return troupe;
  }

  // 73. Taiwanese Night Market Classic Ring Toss Grand Arena (夜市經典九層套圈圈酒瓶特獎陣)
  createRingTossStall() {
    const stall = new THREE.Group();
    stall.name = 'ringTossStall';

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.5 });
    const yellowStripeMat = new THREE.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.5 });
    const bottleGlassMat = new THREE.MeshStandardMaterial({
      color: 0x2e7d32,
      roughness: 0.1,
      metalness: 0.3,
      transparent: true,
      opacity: 0.85
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, roughness: 0.2, metalness: 0.8 });
    const redPlasticMat = new THREE.MeshStandardMaterial({ color: 0xf44336, roughness: 0.5 });
    const lightBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff9c4, emissive: 0xfff59d, emissiveIntensity: 2.2 });

    // Wooden Stepped Grandstand Bleachers (4.6m wide x 3.0m deep)
    const tiers = 4;
    for (let t = 0; t < tiers; t++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 0.22, 0.65),
        woodMat
      );
      step.position.set(0, 0.2 + t * 0.22, -0.9 + t * 0.6);
      stall.add(step);
    }

    // Array of 32 Vintage Green Taiwan Beer Glass Bottles
    const bottles = [];
    for (let row = 0; row < tiers; row++) {
      const zPos = -0.9 + row * 0.6;
      const yPos = 0.31 + row * 0.22;
      for (let col = -3; col <= 3; col++) {
        // Skip center on top row for grand prize
        if (row === tiers - 1 && Math.abs(col) <= 1) continue;

        const bottle = new THREE.Group();
        bottle.position.set(col * 0.58, yPos, zPos);

        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.32, 8), bottleGlassMat);
        body.position.y = 0.16;
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.18, 8), bottleGlassMat);
        neck.position.y = 0.38;
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 8), goldMat);
        cap.position.y = 0.48;

        bottle.add(body, neck, cap);
        stall.add(bottle);
        bottles.push(bottle);
      }
    }

    // Top Tier Centerpiece: Golden Maneki-Neko Lucky Cat Grand Prize (特獎招財金貓)
    const grandPrize = new THREE.Group();
    grandPrize.position.set(0, 0.31 + (tiers - 1) * 0.22, -0.9 + (tiers - 1) * 0.6);

    const catBody = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), goldMat);
    catBody.position.y = 0.24;
    const catHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), goldMat);
    catHead.position.y = 0.52;
    const catEarL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 6), goldMat);
    catEarL.position.set(-0.1, 0.68, 0);
    const catEarR = catEarL.clone();
    catEarR.position.x = 0.1;

    // Waving Golden Paw
    const catPaw = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 6), goldMat);
    catPaw.position.set(0.15, 0.48, 0.1);
    catPaw.rotation.z = -0.5;

    grandPrize.add(catBody, catHead, catEarL, catEarR, catPaw);
    stall.add(grandPrize);

    // Front Counter & Red Plastic Ring Buckets (櫃台與套圈圈塑膠桶)
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.8, 0.5), woodMat);
    counter.position.set(0, 0.4, -1.5);
    stall.add(counter);

    [-1.2, 0.0, 1.2].forEach(bx => {
      const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.3, 10), redPlasticMat);
      bucket.position.set(bx, 0.95, -1.5);

      // Stack of toss rings inside
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 6, 12), redPlasticMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.14;
      bucket.add(ring);

      stall.add(bucket);
    });

    // Retro Striped Canopy Roof (紅白/黃紅白相間棚架)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.1, 3.4), canopyMat);
    roof.position.set(0, 2.7, 0);
    roof.rotation.x = 0.1;
    stall.add(roof);

    // 4 Corner Poles
    [[-2.3, -1.6], [2.3, -1.6], [-2.3, 1.6], [2.3, 1.6]].forEach(([px, pz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), woodMat);
      pole.position.set(px, 1.3, pz);
      stall.add(pole);
    });

    // Overhead Carnival Light String (8 Tungsten Fairy Bulbs)
    for (let lx = -2.0; lx <= 2.0; lx += 0.55) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), lightBulbMat);
      bulb.position.set(lx, 2.5, -1.55);
      stall.add(bulb);
    }

    // Top Signboard: "夜市傳統套圈圈・一桶50・套中特獎！"
    const signTex = this.createTextTexture('夜市傳統套圈圈', '#ffd600', '#c62828', 34, '一桶五十・神準套中特獎金貓！');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 0.75),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xc62828, emissiveIntensity: 0.35 })
    );
    sign.position.set(0, 2.9, -1.6);
    stall.add(sign);

    stall.userData = {
      bottles,
      grandPrize
    };

    return stall;
  }

  // 74. Classic Taiwanese Ba-Pu Ice Cream Tricycle (古早味叭噗三輪冰淇淋車與十八啦彈珠台)
  createBapuTricycle() {
    const trike = new THREE.Group();
    trike.name = 'bapuTricycle';

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.5, metalness: 0.8 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 });
    const chromeMat = this.materials.chrome;
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.9 });
    const hornRedMat = new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.4 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, roughness: 0.3, metalness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xe0f7fa, transparent: true, opacity: 0.65 });

    // Front Bicycle Half (Frame, Handlebars, Front Wheel)
    const frontFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.95), steelMat);
    frontFrame.position.set(0, 0.65, 0.7);
    frontFrame.rotation.x = -0.3;
    trike.add(frontFrame);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.65), chromeMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.05, 0.55);
    trike.add(handlebar);

    // Front Wheel
    const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.06, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const frontWheel = new THREE.Mesh(wheelGeo, rubberMat);
    frontWheel.position.set(0, 0.3, 1.05);
    trike.add(frontWheel);

    // Traditional Squeeze Bulb Horn on Handlebar (紅球叭噗喇叭)
    const hornGroup = new THREE.Group();
    hornGroup.position.set(0.22, 1.08, 0.55);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), hornRedMat);
    bulb.position.set(0, 0, -0.06);
    const trumpet = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 8), brassMat);
    trumpet.rotation.x = -Math.PI / 2;
    trumpet.position.set(0, 0, 0.06);
    hornGroup.add(bulb, trumpet);
    trike.add(hornGroup);

    // Rear Wooden Cargo Wagon Body (1.35m long x 0.9m wide x 0.65m high)
    const wagon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.65, 1.35), woodMat);
    wagon.position.set(0, 0.55, -0.3);
    trike.add(wagon);

    // 2 Rear Wheels
    const wheels = [frontWheel];
    [-0.5, 0.5].forEach(wx => {
      const rw = new THREE.Mesh(wheelGeo, rubberMat);
      rw.position.set(wx, 0.3, -0.3);
      trike.add(rw);
      wheels.push(rw);
    });

    // 2 Insulated Stainless Steel Ice Cream Tubs (不鏽鋼冰桶)
    [-0.22, 0.22].forEach(tx => {
      const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.35, 12), chromeMat);
      tub.position.set(tx, 0.95, -0.2);

      const lidHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.08), brassMat);
      lidHandle.rotation.z = Math.PI / 2;
      lidHandle.position.set(0, 0.19, 0);
      tub.add(lidHandle);

      trike.add(tub);
    });

    // Glass Sneeze Guard / Display Case
    const glassGuard = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 0.6), glassMat);
    glassGuard.position.set(0, 1.05, -0.2);
    trike.add(glassGuard);

    // Giant 3-Scoop Ice Cream Cone Display Model
    const conePost = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4), chromeMat);
    conePost.position.set(-0.35, 1.1, -0.75);
    const waffleCone = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.25, 8), new THREE.MeshStandardMaterial({ color: 0xd7ccc8 }));
    waffleCone.rotation.x = Math.PI;
    waffleCone.position.set(0, 0.25, 0);
    conePost.add(waffleCone);

    // 3 Scoops: Taro (purple), Plum (pink), Passionfruit (yellow)
    const scoopColors = [0xba68c8, 0xf06292, 0xffd54f];
    scoopColors.forEach((sc, idx) => {
      const scoop = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 8, 8),
        new THREE.MeshStandardMaterial({ color: sc, roughness: 0.7 })
      );
      scoop.position.set(
        Math.cos(idx * 2.1) * 0.05,
        0.35 + idx * 0.08,
        Math.sin(idx * 2.1) * 0.05
      );
      conePost.add(scoop);
    });
    trike.add(conePost);

    // Side-mounted "18-Dice" (十八啦) Game Table
    const diceBox = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.3), woodMat);
    diceBox.position.set(0.48, 0.75, -0.6);
    const diceCover = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), glassMat);
    diceCover.position.set(0, 0.06, 0);
    diceBox.add(diceCover);
    trike.add(diceBox);

    trike.userData = {
      horn: hornGroup,
      diceBox,
      wheels
    };

    return trike;
  }

  // 75. Heavy-Duty Concrete Mixer Truck (台灣預拌混凝土車 / 旋轉攪拌筒工程卡車)
  createConcreteMixerTruck() {
    const truck = new THREE.Group();
    truck.name = 'concreteMixerTruck';

    const cabBlueMat = new THREE.MeshStandardMaterial({ color: 0x1976d2, roughness: 0.4, metalness: 0.3 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.4 });
    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.8, metalness: 0.6 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.35, metalness: 0.8 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.9 });
    const chromeMat = this.materials.chrome;
    const windowMat = new THREE.MeshStandardMaterial({ color: 0x1a237e, roughness: 0.1, metalness: 0.8 });
    const chevronGreenMat = new THREE.MeshStandardMaterial({ color: 0x00c853, roughness: 0.5 });

    // Heavy Steel Ladder Chassis (7.8m long x 2.2m wide x 0.45m high)
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.35, 7.6), chassisMat);
    chassis.position.set(0, 0.65, 0);
    truck.add(chassis);

    // 10 Heavy Truck Wheels (3 Axles: 1 front, 2 rear tandem)
    const wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.3, 14);
    wheelGeo.rotateZ(Math.PI / 2);

    const axleZ = [2.5, -1.6, -2.9]; // Front axle, tandem rear axles
    axleZ.forEach((az, axIdx) => {
      [-1.1, 1.1].forEach(wx => {
        const wheel = new THREE.Mesh(wheelGeo, tireMat);
        wheel.position.set(wx, 0.48, az);

        // Chrome hubcap
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.32, 8), chromeMat);
        hub.rotateZ(Math.PI / 2);
        wheel.add(hub);

        truck.add(wheel);
        wheels.push(wheel);
      });
    });

    // Cab-Over Truck Driver Cabin (前置柴油平頭車頭)
    const cab = new THREE.Group();
    cab.position.set(0, 1.65, 2.7);

    const cabBody = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.8, 1.8), cabBlueMat);
    cab.add(cabBody);

    // Windshield Glass
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.85), windowMat);
    windshield.position.set(0, 0.35, 0.91);
    cab.add(windshield);

    // Front Chrome Grille & Bumper
    const grille = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.55), chromeMat);
    grille.position.set(0, -0.45, 0.91);
    cab.add(grille);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.3, 0.3), steelMat);
    bumper.position.set(0, -0.8, 0.95);
    cab.add(bumper);

    // Roof Air Horns & Amber Warning Beacon
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.5, 8), chromeMat);
    horn.rotation.x = Math.PI / 2;
    horn.position.set(0.65, 1.0, 0.2);
    cab.add(horn);

    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.15, 8),
      new THREE.MeshStandardMaterial({ color: 0xffab00, emissive: 0xffab00, emissiveIntensity: 2.0 })
    );
    beacon.position.set(0, 1.0, 0.2);
    cab.add(beacon);

    truck.add(cab);

    // Giant Angled Biconical Rotating Mixing Drum (旋轉水泥攪拌桶)
    const drumPivot = new THREE.Group();
    drumPivot.position.set(0, 1.9, -0.6);
    drumPivot.rotation.x = -0.24; // Slanted backward at ~14 degrees

    // Drum Main Pear-shaped Body (dual truncated cones joined together)
    const drumFront = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 0.55, 2.5, 16), whiteMat);
    drumFront.position.z = 1.25;
    drumFront.rotation.x = Math.PI / 2;

    const drumRear = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.3, 2.5, 16), whiteMat);
    drumRear.position.z = -1.25;
    drumRear.rotation.x = Math.PI / 2;

    // Green warning chevron spiral stripes around drum
    for (let s = -2; s <= 2; s++) {
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.08, 6, 16), chevronGreenMat);
      stripe.position.set(0, 0, s * 0.7);
      drumPivot.add(stripe);
    }

    drumPivot.add(drumFront, drumRear);
    truck.add(drumPivot);

    // Rear Discharge Hopper & Swiveling Chute (後方進出料斗與折疊溜槽)
    const hopper = new THREE.Mesh(new THREE.ConeGeometry(0.65, 0.8, 8), steelMat);
    hopper.rotation.x = Math.PI;
    hopper.position.set(0, 2.7, -3.2);
    truck.add(hopper);

    const chute = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 1.4), steelMat);
    chute.position.set(0, 1.4, -3.6);
    chute.rotation.x = -0.45;
    truck.add(chute);

    truck.userData = {
      mixerDrum: drumPivot,
      wheels,
      chute
    };

    return truck;
  }

  // 76. Taiwan Traditional Wheel Cake Pushcart (萬丹紅豆餅 / 車輪餅雙旋轉銅烤盤攤車)
  createWheelCakeCart() {
    const cart = new THREE.Group();
    cart.name = 'wheelCakeCart';

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.7 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, roughness: 0.3, metalness: 0.85 });
    const cakeCrustMat = new THREE.MeshStandardMaterial({ color: 0xd7a15c, roughness: 0.7 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xe0f7fa, transparent: true, opacity: 0.7 });
    const lampGlowMat = new THREE.MeshStandardMaterial({ color: 0xffb74d, emissive: 0xffa726, emissiveIntensity: 2.4 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1565c0, roughness: 0.6 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.9 });

    // Pushcart Wooden Counter Table (2.0m wide x 1.1m deep x 0.85m high)
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 1.1), woodMat);
    table.position.set(0, 0.425, 0);
    cart.add(table);

    // 2 Large Spoked Bicycle Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.06, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    [-1.05, 1.05].forEach(wx => {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.38, 0);
      cart.add(w);
    });

    // Twin Rotating Circular Brass Baking Griddles (雙圓形車輪餅銅烤爐)
    const griddles = [];
    [-0.55, 0.15].forEach((gx, gIdx) => {
      const griddle = new THREE.Group();
      griddle.position.set(gx, 0.88, 0.05);

      // Main circular brass griddle base
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.06, 16), brassMat);
      griddle.add(plate);

      // 8 Circular recessed baking molds with baking wheel cakes
      for (let m = 0; m < 8; m++) {
        const ang = (m / 8) * Math.PI * 2;
        const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.045, 10), cakeCrustMat);
        cake.position.set(Math.cos(ang) * 0.25, 0.04, Math.sin(ang) * 0.25);
        griddle.add(cake);
      }

      cart.add(griddle);
      griddles.push(griddle);
    });

    // Glass Showcase Warming Display Box on the right (玻璃保溫展示箱)
    const showcase = new THREE.Group();
    showcase.position.set(0.68, 0.88, 0.05);

    const glassBox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.45, 0.75), glassMat);
    glassBox.position.y = 0.225;
    showcase.add(glassBox);

    // Stacks of golden finished wheel cakes inside
    for (let c = 0; c < 6; c++) {
      const stkCake = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.045, 10), cakeCrustMat);
      stkCake.position.set((c % 2 - 0.5) * 0.16, 0.04 + Math.floor(c / 2) * 0.055, 0);
      showcase.add(stkCake);
    }

    // Warm Glowing Incandescent Heat Lamp
    const heatLamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), lampGlowMat);
    heatLamp.position.set(0, 0.4, 0);
    showcase.add(heatLamp);
    cart.add(showcase);

    // Retro Striped Canvas Parasol Umbrella (遮陽大雨傘)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.2), this.materials.chrome);
    pole.position.set(0.9, 1.1, -0.45);
    cart.add(pole);

    const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.45, 12), canopyMat);
    umbrella.position.set(0.9, 2.2, -0.45);
    cart.add(umbrella);

    // Front Wooden Sign: "萬丹紅豆餅・皮脆餡多・爆漿奶油"
    const signTex = this.createTextTexture('萬丹紅豆餅', '#ffffff', '#b71c1c', 32, '爆漿奶油・綿密紅豆・經典菜脯米');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.45),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xb71c1c, emissiveIntensity: 0.25 })
    );
    sign.position.set(0, 0.45, 0.56);
    cart.add(sign);

    cart.userData = {
      griddleLeft: griddles[0],
      griddleRight: griddles[1],
      heatLamp,
      showcase
    };

    return cart;
  }
}



