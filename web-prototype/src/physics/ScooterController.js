// ScooterController.js - Arcade 2-Wheel Scooter Physics, Leaning & Drifting
import * as THREE from 'three';
import { dampedSpring, isTypingTarget } from '../game/RideFeedback.js';
import { modelLoader } from '../models/ModelLoader.js';


// Steering sign used by the physics: positive steer yaws the scooter toward
// screen right (heading goes down), negative toward screen left. So A (left)
// gives -1 and D (right) gives +1.
export function steerFromKeys(keys) {
  let steer = 0;
  if (keys['a'] || keys['arrowleft']) steer -= 1;
  if (keys['d'] || keys['arrowright']) steer += 1;
  return steer;
}

export class ScooterController {
  constructor(scooterMesh, soundManager) {
    this.mesh = scooterMesh;
    this.sound = soundManager;

    // Transform & Motion
    this.position = new THREE.Vector3(0, 0, 0);
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.heading = 0; // Yaw angle in radians (0 = forward +Z)
    this.speed = 0; // m/s (1 m/s = 3.6 km/h)
    this.maxSpeed = 20; // ~72 km/h
    this.boostSpeed = 26; // ~94 km/h (Gutter boost)

    // Acceleration & Braking
    this.acceleration = 18; // m/s^2
    this.brakeForce = 28;
    this.drag = 0.985;
    this.reverseMax = -5;

    // Steering & Leaning (壓車)
    this.steerInput = 0;
    this.throttleInput = 0;
    this.driftInput = false;
    this.hornPressed = false;
    this.wheelieInput = false;

    this.rollAngle = 0; // Lean angle in radians
    this.pitchAngle = 0; // Wheelie pitch angle in radians (front wheel lifted)
    this.maxLean = THREE.MathUtils.degToRad(32);
    this.maxPitch = THREE.MathUtils.degToRad(38);
    this.yawRate = 0;

    // Wheelie state
    this.isWheelie = false;
    this.wheelieTimer = 0;
    this.isPlateHidden = false; // License plate angled downwards to hide from cameras!

    // Ramp Jump & Airborne Physics (施工鋼板斜坡飛躍與滯空物理)
    this.airY = 0;
    this.airVelY = 0;
    this.isAirborne = false;
    this.airTime = 0;

    // Mechanics
    this.isOnGutter = false;
    this.gutterBoostTimer = 0;
    this.isCrashed = false;
    this.crashTimer = 0;
    this.collisionCooldown = 0;
    this.collisionRadius = 0.55; // grows while driving a hijacked car
    this.divineWardCharges = 0;
    this.bumpJolt = 0; // Vertical jolt transferred to cargo
    this.lastBumpTail = 0;

    // Regional County Modifiers
    this.roadFrictionMultiplier = 1.0;
    this.externalRoll = 0; // Hsinchu crosswind tilt
    this.kaohsiungTurnEnabled = false;
    this.kaohsiungStep = 0;
    this.kaohsiungTimer = 0;

    // Upgrades
    this.equippedExhaust = 'stock'; // 'stock', 'white_iron'
    this.equippedBox = 'foam'; // 'foam', 'cushion', 'gyro'
    this.equippedMudguard = 'dream'; // 'dream', 'queen', 'try_me'

    // Visual sub-meshes
    this.steeringStem = this.mesh.getObjectByName('steeringStem');
    this.frontWheel = this.mesh.getObjectByName('frontWheel');
    this.rearWheel = this.mesh.getObjectByName('rearWheel');
    this.rider = this.mesh.getObjectByName('rider');
    this.brakeLamp = this.mesh.getObjectByName('playerBrakeLamp');
    this.brakeGlow = this.mesh.getObjectByName('playerBrakeGlow');
    this.mudguardMesh = this.mesh.getObjectByName('scooterMudguard');
    this.mudguardPitch = -0.15;
    this.mudguardRoll = 0;

    // Particle system for tire smoke / sparks / nitro / wet spray / backfire
    this.particleGroup = new THREE.Group();
    this.tireParticles = [];
    this.sparkParticles = [];
    this.nitroParticles = [];
    this.waterParticles = [];
    this.backfireParticles = [];
    this.backfireTimer = 0;
    this.prevThrottle = 0;
    this.initParticles();

    // Nitro Boost State (結冰水神力加速)
    this.isNitro = false;
    this.nitroTimer = 0;
    this.nitroSpeed = 33; // ~120 km/h!

    // Wet Thermal Marking Drift (熱拌白線滑移物理)
    this.isOnWetLine = false;
    this.wetDriftTimer = 0;
    this.isStormWeather = false;
    this.isTyphoonWeather = false;
    this.windPushForce = 0;
    this.windCounterSteerTimer = 0;
    this.typhoonWindAwarded = false;
    this.isUnderShelter = false;
    this.shelterTimer = 0;
    this.shelterAwarded = false;
    this.onWetDriftSuccess = null;

    // Hydroplaning Puddle Drift (積水水漂漂移物理)
    this.isHydroplaning = false;
    this.hydroplaneTimer = 0;
    this.onHydroplaneSuccess = null;

    // Weight Inertia & Suspension System (懸吊避震與重量感)
    this.suspensionPitch = 0;
    this.suspensionPitchVel = 0;
    this.suspensionY = 0;
    this.suspensionYVel = 0;
    this.longAccel = 0;
    this.prevSpeed = 0;
    this.engineVibePhase = 0;
    this.cameraShakeImpulse = 0;
    this.onRumbleStrip = false;
    this.rumblePhase = 0;

    // Road Patches & Speed Bump Contact State
    this.lastOnBump = false;
    this.lastOnPatch = false;

    // Tire Pressure Maintenance Boost (大眾機車行阿明打氣加成)
    this.tireBoostTimer = 0;
    this.isTireBoosted = false;

    // Alleyway Shortcut State (老街防火巷與夜市後巷探索狀態)
    this.inWestAlley = false;
    this.inEastAlley = false;

    // Power-Slide Drift, Apex Exit Mini-Turbo & Slipstream State (動力滑胎、出彎渦輪與鑽車縫尾流)
    this.isPowerSliding = false;
    this.driftChargeTimer = 0;
    this.driftSlipAngle = 0;
    this.apexBoostTimer = 0;
    this.slipstreamTimer = 0;
    this.launchBiteTimer = 0;
    this.wallScrapeCooldown = 0;

    // Input state
    this.keys = {};
    this.handlingMode = 'comfort';
    this.smoothedSteer = 0;
    this.reverseHold = 0;
    this.onComboCallback = null;
    this.setupInputs();
  }

  triggerHaptic(pattern = [20]) {
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(pattern);
      }
    } catch (_) {}
  }

  setMudguard(style) {
    this.equippedMudguard = style;
    this.mudguardMesh = this.mesh.getObjectByName('scooterMudguard');
  }

  setUnderglow(glowId) {
    this.equippedUnderglow = glowId || 'none';
    const underglow = this.mesh?.getObjectByName?.('scooterUnderglow');
    if (!underglow) return;
    if (this.equippedUnderglow === 'none') {
      underglow.visible = false;
    } else {
      underglow.visible = true;
      const plane = underglow.getObjectByName('underglowPlane');
      const strip = underglow.getObjectByName('underglowStrip');
      let hex = 0x00e5ff;
      if (this.equippedUnderglow === 'magenta') hex = 0xd500f9;
      else if (this.equippedUnderglow === 'cyan') hex = 0x00e5ff;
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

  setupInputs() {
    window.addEventListener('blur', () => { this.keys = {}; this.hornPressed = false; this.sound?.hornUp?.(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.keys = {}; });
    window.addEventListener('keydown', (e) => {
      if (isTypingTarget(e.target)) return;
      this.keys[e.key.toLowerCase()] = true;
      if (e.key === ' ' || e.key.startsWith('Arrow') || e.key === 'Shift') {
        e.preventDefault();
      }
      if (e.key.toLowerCase() === 'h' && !this.hornPressed) {
        if (this.sound?.hornDown) this.sound.hornDown();
        else this.sound?.playHorn();
        this.hornPressed = true;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
      if (e.key.toLowerCase() === 'h') {
        this.hornPressed = false;
        this.sound?.hornUp?.();
      }
    });
  }

  initParticles() {
    // Tire smoke
    const smokeGeo = new THREE.DodecahedronGeometry(0.12, 0);
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0xcccccc, transparent: true, opacity: 0.6 });
    for (let i = 0; i < 20; i++) {
      const p = new THREE.Mesh(smokeGeo, smokeMat.clone());
      p.visible = false;
      p.userData = { life: 0, maxLife: 0.5, vel: new THREE.Vector3() };
      this.particleGroup.add(p);
      this.tireParticles.push(p);
    }

    // Metal gutter sparks (水溝蓋火花)
    const sparkGeo = new THREE.BoxGeometry(0.04, 0.04, 0.08);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffea00 });
    for (let i = 0; i < 25; i++) {
      const sp = new THREE.Mesh(sparkGeo, sparkMat);
      sp.visible = false;
      sp.userData = { life: 0, maxLife: 0.3, vel: new THREE.Vector3() };
      this.particleGroup.add(sp);
      this.sparkParticles.push(sp);
    }

    // Nitro Blue Fire Flames (結冰水氮氣藍焰)
    const nitroGeo = new THREE.BoxGeometry(0.09, 0.09, 0.18);
    const nitroMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    for (let i = 0; i < 35; i++) {
      const np = new THREE.Mesh(nitroGeo, nitroMat);
      np.visible = false;
      np.userData = { life: 0, maxLife: 0.22, vel: new THREE.Vector3() };
      this.particleGroup.add(np);
      this.nitroParticles.push(np);
    }

    // Water spray particles (白線滑移水花噴濺)
    const waterGeo = new THREE.DodecahedronGeometry(0.08, 0);
    const waterMat = new THREE.MeshBasicMaterial({ color: 0x81d4fa, transparent: true, opacity: 0.7 });
    for (let i = 0; i < 30; i++) {
      const wp = new THREE.Mesh(waterGeo, waterMat.clone());
      wp.visible = false;
      wp.userData = { life: 0, maxLife: 0.35, vel: new THREE.Vector3() };
      this.particleGroup.add(wp);
      this.waterParticles.push(wp);
    }

    // Backfire flame & spark particles (改裝白鐵管回火放炮烈焰)
    const backfireGeo = new THREE.DodecahedronGeometry(0.11, 0);
    for (let i = 0; i < 24; i++) {
      const col = i % 3 === 0 ? 0x00e5ff : (i % 2 === 0 ? 0xff3d00 : 0xffea00);
      const bp = new THREE.Mesh(backfireGeo, new THREE.MeshBasicMaterial({ color: col }));
      bp.visible = false;
      bp.userData = { life: 0, maxLife: 0.24, vel: new THREE.Vector3() };
      this.particleGroup.add(bp);
      this.backfireParticles.push(bp);
    }
  }

  emitBackfire(pos) {
    const fwd = this.getForwardVector();
    for (let i = 0; i < 6; i++) {
      for (const bp of this.backfireParticles) {
        if (!bp.visible) {
          bp.visible = true;
          bp.position.copy(pos);
          bp.position.x += (Math.random() - 0.5) * 0.15 + (this.rollAngle > 0 ? 0.25 : -0.25);
          bp.position.y = 0.26 + Math.random() * 0.14;
          bp.position.z += (Math.random() - 0.5) * 0.15;
          bp.userData.life = 0;
          bp.scale.setScalar(1.2 + Math.random() * 0.5);
          bp.userData.vel.set(
            -fwd.x * (12 + Math.random() * 8) + (Math.random() - 0.5) * 3,
            0.6 + Math.random() * 1.5,
            -fwd.z * (12 + Math.random() * 8) + (Math.random() - 0.5) * 3
          );
          break;
        }
      }
    }
  }

  emitWaterSpray(pos) {
    const fwd = this.getForwardVector();
    for (let i = 0; i < 3; i++) {
      for (const wp of this.waterParticles) {
        if (!wp.visible) {
          wp.visible = true;
          wp.position.copy(pos);
          wp.position.x += (Math.random() - 0.5) * 0.25;
          wp.position.y = 0.08;
          wp.position.z += (Math.random() - 0.5) * 0.25;
          wp.material.opacity = 0.7;
          wp.userData.life = 0;
          wp.userData.vel.set(
            -fwd.x * 8 + (Math.random() - 0.5) * 3,
            1.2 + Math.random() * 1.4,
            -fwd.z * 8 + (Math.random() - 0.5) * 3
          );
          break;
        }
      }
    }
  }

  emitWaterPlume(pos) {
    const fwd = this.getForwardVector();
    for (let i = 0; i < 8; i++) {
      for (const wp of this.waterParticles) {
        if (!wp.visible) {
          wp.visible = true;
          wp.position.copy(pos);
          wp.position.x += (Math.random() - 0.5) * 0.45;
          wp.position.y = 0.08 + Math.random() * 0.12;
          wp.position.z += (Math.random() - 0.5) * 0.45;
          wp.userData.life = 0;
          wp.scale.setScalar(1.5 + Math.random() * 0.8);
          wp.userData.vel.set(
            -fwd.x * (8 + Math.random() * 6) + (Math.random() - 0.5) * 4,
            1.8 + Math.random() * 2.5,
            -fwd.z * (8 + Math.random() * 6) + (Math.random() - 0.5) * 4
          );
          break;
        }
      }
    }
  }

  triggerHydroplane(duration = 1.4) {
    this.isHydroplaning = true;
    this.hydroplaneTimer = duration;
    this.emitWaterPlume(this.position);
    this.sound?.playWaterSplash?.();
  }

  emitNitroFlames(pos) {
    const fwd = this.getForwardVector();
    for (let i = 0; i < 3; i++) {
      for (const np of this.nitroParticles) {
        if (!np.visible) {
          np.visible = true;
          np.position.copy(pos);
          np.position.x += (Math.random() - 0.5) * 0.15;
          np.position.y = 0.28;
          np.position.z += (Math.random() - 0.5) * 0.15;
          np.userData.life = 0;
          np.userData.vel.set(
            -fwd.x * 14 + (Math.random() - 0.5) * 2.5,
            0.6 + Math.random() * 0.8,
            -fwd.z * 14 + (Math.random() - 0.5) * 2.5
          );
          break;
        }
      }
    }
  }

  emitTireSmoke(pos) {
    for (const p of this.tireParticles) {
      if (!p.visible) {
        p.visible = true;
        p.position.copy(pos);
        p.position.x += (Math.random() - 0.5) * 0.2;
        p.position.y = 0.1;
        p.position.z += (Math.random() - 0.5) * 0.2;
        p.material.opacity = 0.6;
        p.userData.life = 0;
        p.userData.vel.set((Math.random() - 0.5) * 1.5, 1.2 + Math.random(), (Math.random() - 0.5) * 1.5);
        break;
      }
    }
  }

  emitGutterSparks(pos) {
    for (let i = 0; i < 3; i++) {
      for (const sp of this.sparkParticles) {
        if (!sp.visible) {
          sp.visible = true;
          sp.position.copy(pos);
          sp.position.x += (Math.random() - 0.5) * 0.15;
          sp.position.y = 0.05;
          sp.userData.life = 0;
          sp.userData.vel.set((Math.random() - 0.5) * 3, 2 + Math.random() * 2, -this.speed * 0.6 + (Math.random() - 0.5) * 3);
          break;
        }
      }
    }
  }

  update(dt, cityBounds, gutterPositions, colliders, roadPatches = [], speedBumps = []) {
    this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    if (this.isCrashed) {
      this.crashTimer += dt;
      this.speed = THREE.MathUtils.lerp(this.speed, 0, dt * 5);
      this.rollAngle = THREE.MathUtils.damp(this.rollAngle, 0, 5, dt);
      this.mesh.rotation.set(0, this.heading, 0);
      this.mesh.rotateZ(this.rollAngle);
      if (this.crashTimer > 0.75) {
        this.isCrashed = false;
        this.crashTimer = 0;
      }
      this.updateParticles(dt);
      this.sound?.updateEngine(this.getSpeedKmH(), false);
      return;
    }

    // Tire Pressure Maintenance Boost (大眾機車行打氣保養倒數計時)
    if (this.tireBoostTimer > 0) {
      this.tireBoostTimer -= dt;
      this.isTireBoosted = this.tireBoostTimer > 0;
    } else {
      this.isTireBoosted = false;
    }

    this.wallScrapeCooldown = Math.max(0, (this.wallScrapeCooldown || 0) - dt);
    this.apexBoostTimer = Math.max(0, (this.apexBoostTimer || 0) - dt);
    this.slipstreamTimer = Math.max(0, (this.slipstreamTimer || 0) - dt);
    this.launchBiteTimer = Math.max(0, (this.launchBiteTimer || 0) - dt);

    // 1. Process Inputs
    let throttle = 0;
    if (this.keys['w'] || this.keys['arrowup']) throttle += 1;
    if (this.keys['s'] || this.keys['arrowdown']) throttle -= 1;

    const rawSteer = steerFromKeys(this.keys);

    const brake = !!this.keys[' '];
    const comfort = this.handlingMode === 'comfort';

    // Power-Slide Drift: holding throttle + brake (Space) while actively steering at speed
    const wantsPowerSlide = brake && throttle > 0 && Math.abs(rawSteer) > 0.1 && this.speed > 5.0;
    if (wantsPowerSlide) {
      this.isPowerSliding = true;
      this.driftChargeTimer += dt;
    } else {
      if (this.isPowerSliding && this.driftChargeTimer >= 0.42 && this.speed > 4.5 && !this.isCrashed) {
        this.triggerApexBoost();
      }
      this.isPowerSliding = false;
      this.driftChargeTimer = 0;
    }

    const drift = this.isPowerSliding || (brake && !comfort);
    this.smoothedSteer = THREE.MathUtils.damp(this.smoothedSteer, rawSteer, rawSteer === 0 ? 14 : 9, dt);
    const steer = this.smoothedSteer;
    this.throttleInput = throttle;
    this.steerInput = steer;
    this.driftInput = drift;

    // Road thermal plastic marking check (雙黃線、外側白線、斑馬線、減速標線)
    const onMainYellow = Math.abs(this.position.x) < 0.45;
    const onCrossYellow = (Math.abs(this.position.z - (-115)) < 0.45 || Math.abs(this.position.z - 0) < 0.45 || Math.abs(this.position.z - 115) < 0.45) && (Math.abs(this.position.x) > 6.5 && Math.abs(this.position.x) < 34);
    const onDoubleYellow = onMainYellow || onCrossYellow;

    const onMainWhite = Math.abs(Math.abs(this.position.x) - 5.5) < 0.45;
    const onCrossWhite = (Math.abs(Math.abs(this.position.z - (-115)) - 4.5) < 0.45 || Math.abs(Math.abs(this.position.z - 0) - 4.5) < 0.45 || Math.abs(Math.abs(this.position.z - 115) - 4.5) < 0.45) && (Math.abs(this.position.x) > 6.5 && Math.abs(this.position.x) < 34);
    const onWhiteBorder = onMainWhite || onCrossWhite;

    const onMainCrosswalk = (Math.abs(this.position.z - (-115)) < 4.5 || Math.abs(this.position.z - 0) < 4.5 || Math.abs(this.position.z - 115) < 4.5) && Math.abs(this.position.x) < 5.5;
    const onCrossCrosswalk = (Math.abs(Math.abs(this.position.x) - 6.5) < 2.0) && (Math.abs(this.position.z - (-115)) < 4.5 || Math.abs(this.position.z - 0) < 4.5 || Math.abs(this.position.z - 115) < 4.5);
    const onCrosswalk = onMainCrosswalk || onCrossCrosswalk;

    const isNearInter = Math.abs(this.position.z - (-115)) < 26 || Math.abs(this.position.z - 0) < 26 || Math.abs(this.position.z - 115) < 26;
    const onDecelStripes = isNearInter && (
      Math.abs(Math.abs(this.position.z - (-115)) - 22) < 2.8 ||
      Math.abs(Math.abs(this.position.z - 0) - 22) < 2.8 ||
      Math.abs(Math.abs(this.position.z - 115) - 22) < 2.8
    ) && Math.abs(this.position.x) < 5.5;
    const onRumbleMarkings = onCrosswalk || onDecelStripes;
    const onMarking = onDoubleYellow || onWhiteBorder || onRumbleMarkings;
    const isWetWeather = this.roadFrictionMultiplier < 0.88 || this.isStormWeather || this.isTyphoonWeather;

    this.isOnWetLine = onMarking && isWetWeather;
    let effectiveFriction = this.isOnWetLine
      ? (this.roadFrictionMultiplier * 0.38)
      : this.roadFrictionMultiplier;
    if (this.isTireBoosted) {
      effectiveFriction *= 1.15;
    }

    // 2. Acceleration / Deceleration, CVT Torque Curve & Boosts
    let targetMaxSpeed = comfort ? Math.min(this.maxSpeed, 16.0) : this.maxSpeed;
    if (this.isNitro) {
      targetMaxSpeed = comfort ? 24 : this.nitroSpeed;
      this.nitroTimer -= dt;
      this.emitNitroFlames(this.position);
      if (this.nitroTimer <= 0) {
        this.isNitro = false;
      }
    } else if (this.isOnGutter) {
      targetMaxSpeed = comfort ? 18 : this.boostSpeed;
    }
    if (this.apexBoostTimer > 0) {
      targetMaxSpeed += 4.2;
      this.emitNitroFlames(this.position);
    }
    if (this.slipstreamTimer > 0) {
      targetMaxSpeed += 3.5;
    }

    // CVT Clutch Engagement Bite on throttle re-application
    if (this.prevThrottle <= 0 && throttle > 0 && this.speed >= 0 && this.speed < 12) {
      this.launchBiteTimer = 0.32;
    }
    const cvtTorque = 1.0 + (1.0 - Math.min(Math.abs(this.speed) / 9.5, 1.0)) * 0.38 + (this.launchBiteTimer > 0 ? 0.24 : 0);
    const boostAccelMult = (this.isNitro ? 1.5 : 1) * (this.apexBoostTimer > 0 ? 1.35 : 1);
    const currentAccel = this.acceleration * (comfort ? 0.62 : 0.85) * cvtTorque * boostAccelMult;

    if (this.isPowerSliding) {
      // Power-slide carves through the corner while maintaining momentum above drift floor
      this.reverseHold = 0;
      const slideFloor = Math.min(this.speed, 9.5);
      this.speed = Math.max(slideFloor, this.speed - 4.2 * dt);
      this.emitTireSmoke(this.position);
      if (this.driftChargeTimer >= 0.42) {
        this.emitGutterSparks(this.position);
      }
    } else if (brake) {
      const overrideMult = throttle > 0 ? 1.15 : 1.0;
      const braking = this.brakeForce * overrideMult * Math.max(comfort ? 0.75 : 0.4, effectiveFriction) * dt;
      this.speed = Math.sign(this.speed) * Math.max(0, Math.abs(this.speed) - braking);
      this.reverseHold = 0;
    } else if (throttle > 0) {
      this.reverseHold = 0;
      this.speed += currentAccel * throttle * dt;
    } else if (throttle < 0) {
      if (this.speed > 0.5) {
        // Friction multiplier affects braking (wet rainy roads double braking distance)
        this.speed = Math.max(0, this.speed - this.brakeForce * effectiveFriction * dt);
        this.reverseHold = 0;
        if (effectiveFriction < 0.8 && this.speed > 6) {
          // Wet road slide
          this.emitTireSmoke(this.position);
          this.sound?.playBrakeSqueal();
        } else if (this.speed > 10) {
          this.sound?.playBrakeSqueal();
        }
      } else {
        // Brief stop before reverse prevents accidental backwards launches.
        this.speed = Math.min(this.speed, 0);
        this.reverseHold += dt;
        if (this.reverseHold > 0.35) this.speed = Math.max(this.speed - currentAccel * 0.4 * dt, -2.5);
      }
    } else {
      this.reverseHold = 0;
      this.speed *= Math.exp(-(comfort ? 1.15 : 0.7) * effectiveFriction * dt);
      if (Math.abs(this.speed) < 0.1) this.speed = 0;
    }

    this.speed = THREE.MathUtils.clamp(this.speed, this.reverseMax, targetMaxSpeed);

    // Modified Exhaust Backfire Pop & Bang (改裝白鐵管回火放炮炸街)
    this.backfireTimer = Math.max(0, this.backfireTimer - dt);
    const isWhiteIron = this.equippedExhaust === 'white_iron';
    const isDecel = (this.prevThrottle > 0 && throttle <= 0) || (brake && !this.isPowerSliding && Math.abs(this.speed) > 10);
    if (this.backfireTimer <= 0 && isDecel && !this.isCrashed) {
      if (isWhiteIron && Math.abs(this.speed) > 8) {
        this.backfireTimer = 1.4;
        this.sound?.playBackfire();
        this.emitBackfire(this.position);
        this.bumpJolt = Math.max(this.bumpJolt, 0.16);
        if (this.onComboCallback) {
          this.onComboCallback('【改裝白鐵管・回火放炮炸街！】', 450);
        }
      } else if (Math.abs(this.speed) > 18 && brake) {
        this.backfireTimer = 2.4;
        this.sound?.playBackfire();
        this.emitBackfire(this.position);
        this.bumpJolt = Math.max(this.bumpJolt, 0.12);
        if (this.onComboCallback) {
          this.onComboCallback('【極速煞車回火】放炮震撼音浪！', 350);
        }
      }
    }
    this.prevThrottle = throttle;

    // 3. Steering & Yaw calculation
    // Scooters turn sharper at low-mid speeds; power-slide drift increases yaw rate and slip angle
    const speedAbs = Math.abs(this.speed);
    const turnSensitivity = THREE.MathUtils.lerp(1.75, comfort ? 0.62 : 1.05, Math.min(speedAbs / 18, 1));
    const speedFactor = Math.min(speedAbs / 2.5, 1);
    const hydroSlip = this.isHydroplaning ? 1.55 : 1.0;
    const wetLineSlip = (this.isOnWetLine && speedAbs > 5.5 && (Math.abs(steer) > 0.25 || brake)) ? (comfort ? 1.08 : 1.65) : 1.0;
    const slideTurnMult = this.isPowerSliding ? 1.48 : (drift ? 1.25 : 1);
    this.yawRate = -steer * turnSensitivity * speedFactor * slideTurnMult * wetLineSlip * hydroSlip;

    const targetSlipAngle = this.isPowerSliding ? (-steer * 0.34) : (this.isHydroplaning ? (-steer * 0.42) : 0);
    this.driftSlipAngle = THREE.MathUtils.damp(this.driftSlipAngle || 0, targetSlipAngle, this.isPowerSliding ? 10 : 12, dt);

    if (Math.abs(this.speed) > 0.1) {
      this.heading += this.yawRate * dt * Math.sign(this.speed);
    }

    // Wet Line Drift Visuals, Audio & Combo
    if (this.isOnWetLine && speedAbs > 5.5 && (Math.abs(steer) > 0.25 || brake)) {
      this.emitWaterSpray(this.position);
      if (Math.random() < 0.22) {
        this.sound?.playWaterSplash();
      }
      this.wetDriftTimer += dt;
      if (this.wetDriftTimer > 0.65) {
        const comboTitle = this.roadFrictionMultiplier <= 0.7 ? '【雨港溜冰場神之漂移】白線水上漂！' : '【奪命白線滑移】極限水上漂！';
        const comboPts = this.roadFrictionMultiplier <= 0.7 ? 700 : 500;
        if (this.onComboCallback) this.onComboCallback(comboTitle, comboPts);
        if (this.onWetDriftSuccess) this.onWetDriftSuccess();
        this.wetDriftTimer = -2.5; // Cooldown to avoid repetitive spam in single slide
      }
    } else {
      this.wetDriftTimer = Math.max(0, this.wetDriftTimer - dt * 2);
    }

    // Hydroplaning Dynamics & Plumes
    if (this.isHydroplaning) {
      this.hydroplaneTimer -= dt;
      this.emitWaterSpray(this.position);
      if (Math.random() < 0.25) this.emitWaterPlume(this.position);
      if (this.hydroplaneTimer <= 0) {
        this.isHydroplaning = false;
        if (!this.isCrashed && this.onHydroplaneSuccess) {
          this.onHydroplaneSuccess();
        }
      }
    }

    // 3.5. Kaohsiung Left Turn (高雄式左轉) Maneuver Detection
    if (this.kaohsiungTurnEnabled && Math.abs(this.speed) > 8) {
      const nearIntersection = Math.abs(this.position.z - (-115)) < 15 || Math.abs(this.position.z - 0) < 15 || Math.abs(this.position.z - 115) < 15;
      if (nearIntersection && steer < -0.7) { // cutting hard left!
        this.kaohsiungTimer += dt;
        if (this.kaohsiungTimer > 0.6 && this.kaohsiungStep === 0) {
          this.kaohsiungStep = 1;
          if (this.onComboCallback) this.onComboCallback('【正宗高雄式左轉】港都霸王！', 1000);
          this.sound?.speak('正宗高雄式左轉啦！');
          setTimeout(() => { this.kaohsiungStep = 0; this.kaohsiungTimer = 0; }, 4000);
        }
      } else {
        this.kaohsiungTimer = 0;
      }
    }

    // Typhoon Crosswind Physics & Bridge Shelter Detection
    const isRaining = this.isStormWeather || this.isTyphoonWeather;
    const underBridge = (Math.abs(this.position.z - (-45)) < 14 && Math.abs(this.position.x) < 8.5);
    const underPavilion = (Math.abs(this.position.x - 210) < 18 && Math.abs(this.position.z - (-320)) < 18);
    this.isUnderShelter = isRaining && (underBridge || underPavilion);

    if (this.isUnderShelter) {
      this.shelterTimer += dt;
      if (this.shelterTimer > 1.0 && !this.shelterAwarded) {
        this.shelterAwarded = true;
        if (this.onComboCallback) this.onComboCallback('【橋下躲暴雨標準機車族】內行老司機！', 700);
        this.sound?.speak?.('好險！趕快躲橋下避雨！');
      }
    } else {
      this.shelterTimer = 0;
      if (!isRaining) {
        this.shelterAwarded = false;
      }
    }

    if (this.isTyphoonWeather) {
      if (this.fixedWindPushForce != null) {
        this.windPushForce = this.fixedWindPushForce;
      } else {
        const timeSec = Date.now() * 0.001;
        const baseWind = Math.sin(timeSec * 1.8) * 2.8;
        const gust = (Math.sin(timeSec * 4.2) > 0.6) ? 2.2 : 0;
        this.windPushForce = baseWind + (baseWind > 0 ? gust : -gust);
      }

      if (!this.isUnderShelter) {
        this.position.x += this.windPushForce * dt;
        this.externalRoll = THREE.MathUtils.lerp(this.externalRoll, this.windPushForce * 0.08, dt * 6);

        // Counter-steering against crosswind while driving fast
        const isCounterSteering = Math.abs(steer * this.windPushForce) > 0.25 && Math.abs(this.speed) > 8.5;
        if (isCounterSteering && !this.isCrashed) {
          this.windCounterSteerTimer += dt;
          if (this.windCounterSteerTimer > 1.8 && !this.typhoonWindAwarded) {
            this.typhoonWindAwarded = true;
            if (this.onComboCallback) this.onComboCallback('【風雨無阻神級騎士】強烈颱風逆風破浪！', 950);
            this.sound?.speak?.('強烈颱風也擋不住外送的決心！');
          }
        } else {
          this.windCounterSteerTimer = Math.max(0, this.windCounterSteerTimer - dt);
        }
      }
    } else {
      this.windPushForce = 0;
      this.externalRoll = THREE.MathUtils.lerp(this.externalRoll, 0, dt * 8);
      this.windCounterSteerTimer = 0;
      this.typhoonWindAwarded = false;
    }

    // 4. Scooter Leaning (壓車傾角) & Wheelie Pitch (翹孤輪) + Crosswind Roll
    const targetLean = this.isPowerSliding
      ? steer * this.maxLean * 1.15 // Deep aggressive lean while power-sliding
      : (drift
        ? steer * this.maxLean * 0.7
        : steer * this.maxLean * Math.min(Math.abs(this.speed) / this.maxSpeed, 1) * (comfort ? 0.75 : 1));

    // External crosswind roll pushes scooter chassis sideways
    this.rollAngle = THREE.MathUtils.lerp(this.rollAngle, targetLean + this.externalRoll, dt * 9);

    // Wheelie Trigger (Shift or Q)
    const wheelieRequested = (this.keys['shift'] || this.keys['q']) && this.speed > 5;
    if (wheelieRequested) {
      this.isWheelie = true;
      this.wheelieTimer += dt;
      this.pitchAngle = THREE.MathUtils.lerp(this.pitchAngle, this.maxPitch, dt * 6);
      this.isPlateHidden = (this.pitchAngle > 0.3);

      // Loop out crash if held too long without letting go!
      if (this.wheelieTimer > 4.2) {
        this.triggerCrash(10);
        this.sound?.speak('幹！翹孤輪翻車啦！');
      } else if (this.wheelieTimer > 1.5 && Math.random() < 0.05) {
        if (this.onComboCallback) this.onComboCallback('神之翹孤輪極限壓尾！', 600);
      }

      // Special Ability for "阿公瓦斯車": Gas Jet Propulsion
      if (this.equippedVehicle === 'gas_tank') {
        this.gasJetCooldown = Math.max(0, (this.gasJetCooldown || 0) - dt);
        if (wheelieRequested && this.gasJetCooldown <= 0) {
          this.gasJetCooldown = 3.5;
          this.speed = Math.min(this.speed + 5.5, this.maxSpeed + 4);
          this.emitTireSmoke(this.position);
          this.sound?.playGasHiss();
          this.sound?.speak('瓦斯噴射推進！');
          if (this.onComboCallback) this.onComboCallback('【阿公瓦斯氣閥噴射推進】！', 600);
        }
      }
    } else {
      this.isWheelie = false;
      this.wheelieTimer = 0;
      const launchLift = (this.launchBiteTimer > 0 && throttle > 0) ? 0.045 : 0;
      this.pitchAngle = THREE.MathUtils.lerp(this.pitchAngle, launchLift, dt * 10);
      this.isPlateHidden = false;
    }

    // 5. Update Position
    const forward = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    const distance = this.speed * dt;
    const substeps = Math.max(1, Math.ceil(Math.abs(distance) / 0.22));
    const deltaMove = forward.clone().multiplyScalar(distance / substeps);
    for (let step = 0; step < substeps; step++) {
      this.position.add(deltaMove);

    // 5.5. Solid Obstacle & Building Wall Collision Resolution (防穿牆與擦撞滑牆救車物理)
    if (colliders && colliders.length > 0) {
      const radius = this.collisionRadius;
      for (const c of colliders) {
        if (this.position.x < c.minX - radius || this.position.x > c.maxX + radius ||
            this.position.z < c.minZ - radius || this.position.z > c.maxZ + radius) continue;
        const closestX = Math.max(c.minX, Math.min(this.position.x, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(this.position.z, c.maxZ));
        const dx = this.position.x - closestX;
        const dz = this.position.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          let nx = 0, nz = 0, pen = 0;

          if (dist > 0.0001) {
            nx = dx / dist;
            nz = dz / dist;
            pen = radius - dist;
          } else {
            // Inside box, push out to nearest edge
            const dl = this.position.x - c.minX;
            const dr = c.maxX - this.position.x;
            const db = this.position.z - c.minZ;
            const dtEdge = c.maxZ - this.position.z;
            const minEdge = Math.min(dl, dr, db, dtEdge);

            if (minEdge === dl) { nx = -1; nz = 0; pen = dl + radius; }
            else if (minEdge === dr) { nx = 1; nz = 0; pen = dr + radius; }
            else if (minEdge === db) { nx = 0; nz = -1; pen = db + radius; }
            else { nx = 0; nz = 1; pen = dtEdge + radius; }
          }

          if (this.hitSolid(nx, nz, pen, forward)) {
            deltaMove.copy(forward).multiplyScalar(distance / substeps);
          }
        }
      }
    }
      // Do not keep advancing after an impact stops or reverses the scooter.
      if (this.isCrashed || this.speed === 0 || Math.sign(this.speed) !== Math.sign(distance)) break;
    }

    // Keep within world bounds
    if (cityBounds) {
      this.position.x = THREE.MathUtils.clamp(this.position.x, cityBounds.minX, cityBounds.maxX);
      this.position.z = THREE.MathUtils.clamp(this.position.z, cityBounds.minZ, cityBounds.maxZ);
    }

    // 6. Check "水溝蓋跑法" (Gutter running boost)
    this.isOnGutter = false;
    if (gutterPositions) {
      for (const g of gutterPositions) {
        if (Math.abs(this.position.x - g.x) < 0.55 && Math.abs(this.position.z - g.z) < g.length / 2) {
          this.isOnGutter = true;
          this.emitGutterSparks(this.position);
          this.sound?.playGutterSparks();
          break;
        }
      }
    }

    // 6.5. Side Alleyway Shortcut Discovery (鑽進防火巷與夜市後巷探索獎勵)
    if (this.position.x < -28.5 && this.position.x > -35.5) {
      if (!this.inWestAlley) {
        this.inWestAlley = true;
        if (this.onComboCallback) {
          this.onComboCallback('【鑽進西側老街防火巷】捷徑老司機！', 350);
        }
      }
    } else {
      this.inWestAlley = false;
    }

    if (this.position.x > 28.5 && this.position.x < 35.5) {
      if (!this.inEastAlley) {
        this.inEastAlley = true;
        if (this.onComboCallback) {
          this.onComboCallback('【切入東側夜市後巷】美食街飄香！', 350);
        }
      }
    } else {
      this.inEastAlley = false;
    }

    // 7. Suspension, Weight Transfer & Mechanical Dynamics (懸吊避震、點頭/後沉與機械震動)
    this.longAccel = (this.speed - this.prevSpeed) / Math.max(dt, 0.001);
    this.prevSpeed = this.speed;

    // Pitch Target: Squat on acceleration (-pitch), Dive on braking (+pitch)
    let targetPitch = 0;
    if (this.longAccel > 0) {
      targetPitch = -Math.min(0.045, this.longAccel * 0.0028); // Accel Squat (車尾下沉)
    } else if (this.longAccel < 0) {
      targetPitch = Math.min(0.075, -this.longAccel * 0.0042); // Brake Dive (前懸吊壓縮點頭)
    }

    // Critically damped spring for suspension pitch
    [this.suspensionPitch, this.suspensionPitchVel] = dampedSpring(
      this.suspensionPitch, this.suspensionPitchVel, targetPitch, 6.5, dt);

    // Road texture micro-roughness & Deceleration stripes chatter
    const speedKmH = Math.abs(this.getSpeedKmH());
    let roadTexture = 0;
    if (speedKmH > 3.0) {
      roadTexture = (Math.sin(this.position.z * 18.0) * 0.005 + Math.sin(this.position.x * 24.0) * 0.003);
    }

    // Roadway chatter over crosswalks, stoplines, or rumble markings
    // The fading cargo signal is not a fresh suspension impulse every frame.
    let currentBump = this.bumpJolt > this.lastBumpTail + 0.000001 ? this.bumpJolt : 0;

    // Road Patches Contact (瀝青管線回填補丁震動回饋)
    let onPatch = false;
    if (roadPatches && roadPatches.length > 0) {
      for (const p of roadPatches) {
        if (Math.abs(this.position.x - p.x) < p.halfW && Math.abs(this.position.z - p.z) < p.halfL) {
          onPatch = true;
          break;
        }
      }
    }
    if (onPatch && !this.lastOnPatch && Math.abs(this.speed) > 2.5) {
      currentBump = Math.max(currentBump, 0.16);
      this.sound?.playSuspensionThud?.();
      this.triggerHaptic([15]);
    }
    this.lastOnPatch = onPatch;

    // Speed Bump Contact (黃黑斜紋減速丘回饋)
    let onBump = false;
    if (speedBumps && speedBumps.length > 0) {
      for (const b of speedBumps) {
        if (Math.abs(this.position.x - b.x) < b.halfW && Math.abs(this.position.z - b.z) < b.halfL) {
          onBump = true;
          break;
        }
      }
    }
    if (onBump && !this.lastOnBump) {
      if (speedKmH > 35) {
        currentBump = Math.max(currentBump, 0.38);
        this.speed *= 0.88;
        this.sound?.playSuspensionThud?.();
        this.triggerHaptic([40, 25, 40]);
        if (this.onComboCallback) {
          this.onComboCallback('【飛越減速丘】底盤狂震！', 200);
        }
      } else {
        currentBump = Math.max(currentBump, 0.14);
        this.sound?.playSuspensionThud?.();
        this.triggerHaptic([20]);
      }
    }
    this.lastOnBump = onBump;

    if (this.isOnGutter) {
      roadTexture += Math.sin(this.position.z * 28) * 0.012;
    } else if (onRumbleMarkings && speedKmH > 6.0) {
      this.onRumbleStrip = true;
      this.rumblePhase += dt * Math.min(48.0, speedKmH * 3.8);
      const chatter = Math.sin(this.rumblePhase) * 0.018;
      roadTexture += chatter;
      this.cameraShakeImpulse = Math.max(this.cameraShakeImpulse, 0.038);
      if (Math.sin(this.rumblePhase) > 0.82 && (!this.lastRumbleSound || performance.now() - this.lastRumbleSound > 95)) {
        this.sound?.playRumbleStrip?.();
        this.lastRumbleSound = performance.now();
      }
    } else if (!comfort && Math.random() < 1 - Math.exp(-1.5 * dt) && Math.abs(this.speed) > 6) {
      currentBump = Math.max(currentBump, 0.12 + Math.random() * 0.15);
      this.onRumbleStrip = false;
    } else {
      this.onRumbleStrip = false;
    }

    // Add bump impulse to vertical suspension spring
    if (currentBump > 0.01) {
      this.suspensionYVel += currentBump * 2.2;
      this.cameraShakeImpulse = Math.max(this.cameraShakeImpulse, currentBump * 0.85);
      if (currentBump > 0.28) {
        this.sound?.playSuspensionThud?.();
      }
    }
    // Dampen bumpJolt smoothly so Boba and cargo physics can feel the impact
    this.bumpJolt = THREE.MathUtils.damp(Math.max(currentBump, this.bumpJolt), 0, 10.0, dt);
    this.lastBumpTail = this.bumpJolt;

    // Vertical suspension spring simulation
    [this.suspensionY, this.suspensionYVel] = dampedSpring(
      this.suspensionY, this.suspensionYVel, roadTexture, 8, dt);
    const boundedY = THREE.MathUtils.clamp(this.suspensionY, -0.05, 0.07);
    if (boundedY !== this.suspensionY) this.suspensionYVel = 0;
    this.suspensionY = boundedY;

    // 7.5. Ramp Jump & Airborne Physics (施工鋼板斜坡飛躍與滯空落地緩衝)
    let airPitch = 0;
    if (this.isAirborne || this.airY > 0 || this.airVelY > 0) {
      this.airTime += dt;
      this.airY += this.airVelY * dt;
      this.airVelY -= 18.0 * dt;
      airPitch = THREE.MathUtils.clamp(this.airVelY * 0.045, -0.14, 0.28);
      if (this.airY <= 0 && this.airVelY <= 0) {
        const impactVel = Math.abs(this.airVelY);
        const totalAirTime = this.airTime;
        this.airY = 0;
        this.airVelY = 0;
        this.isAirborne = false;
        this.airTime = 0;
        this.suspensionYVel -= Math.min(1.6, impactVel * 0.16);
        this.bumpJolt = Math.max(this.bumpJolt, Math.min(0.26, impactVel * 0.032));
        this.cameraShakeImpulse = Math.max(this.cameraShakeImpulse, 0.22);
        this.emitGutterSparks(this.position);
        this.sound?.playSuspensionThud?.();
        this.triggerHaptic([35, 20, 45]);
        if (totalAirTime >= 0.32 && !this.isCrashed && this.onComboCallback) {
          this.onComboCallback('🚀 台灣路面起飛！完美滯空落地！', 500);
        }
      }
    }

    // Engine mechanical vibration (Idle buzzing & High-RPM rumble)
    this.engineVibePhase += dt;
    const isIdle = speedKmH < 1.0;
    const vibeFreq = isIdle ? 16.0 : (24.0 + speedKmH * 0.35);
    const vibeAmp = isIdle ? 0.0028 : Math.min(0.0055, 0.0015 + (speedKmH / 90.0) * 0.004);
    const engineVibeY = Math.sin(this.engineVibePhase * vibeFreq) * vibeAmp;
    const engineVibeRoll = Math.cos(this.engineVibePhase * vibeFreq * 1.2) * vibeAmp * 0.4;

    // 8. Apply Transforms to Mesh
    this.mesh.position.set(
      this.position.x,
      0.05 + this.suspensionY + this.airY + engineVibeY + (this.pitchAngle * 0.25),
      this.position.z
    );

    // Orientation: Heading (Y) + Power-slide slip angle + Leaning roll (Z) + Wheelie/Suspension/Air pitch (X)
    this.mesh.rotation.set(0, 0, 0);
    this.mesh.rotation.y = this.heading + (this.driftSlipAngle || 0);
    this.mesh.rotateZ(this.rollAngle + engineVibeRoll);
    this.mesh.rotateX(-this.pitchAngle + this.suspensionPitch - airPitch);

    // Steering Handlebar & Front Wheel Articulation (含單缸怠速龍頭抖動與甩尾反打龍頭)
    const counterSteerOffset = this.isPowerSliding ? -(this.driftSlipAngle || 0) * 0.65 : 0;
    const steerAngle = -steer * 0.45 + counterSteerOffset;
    if (this.steeringStem) {
      const idleHandlebarJitter = isIdle
        ? Math.sin(this.engineVibePhase * 36.0) * 0.016
        : Math.sin(this.engineVibePhase * 24.0) * 0.003;
      this.steeringStem.rotation.y = steerAngle + idleHandlebarJitter;
      this.steeringStem.rotation.z = isIdle ? Math.cos(this.engineVibePhase * 32.0) * 0.006 : 0;
    }

    // Dynamic Mudguard Pendulum Swing (擋泥板女神動態鐘擺晃動物理)
    if (!this.mudguardMesh && this.mesh) {
      this.mudguardMesh = this.mesh.getObjectByName('scooterMudguard');
    }
    if (this.mudguardMesh) {
      const targetFlapPitch = -THREE.MathUtils.clamp(this.speed * 0.038 + this.longAccel * 0.012, -0.6, 0.8);
      const targetFlapRoll = -THREE.MathUtils.clamp(steer * 0.28 - this.rollAngle * 0.5, -0.4, 0.4);
      this.mudguardPitch = THREE.MathUtils.damp(this.mudguardPitch || 0, targetFlapPitch, 12, dt);
      this.mudguardRoll = THREE.MathUtils.damp(this.mudguardRoll || 0, targetFlapRoll, 10, dt);
      this.mudguardMesh.rotation.x = this.mudguardPitch;
      this.mudguardMesh.rotation.z = this.mudguardRoll;
    }

    // Wheel Rotation with YXZ Euler decoupling
    const wheelRotDelta = (this.speed * dt) / 0.24;
    if (this.frontWheel) {
      this.frontWheel.rotation.order = 'YXZ';
      this.frontWheel.rotation.y = steerAngle;
      this.frontWheel.rotation.x += wheelRotDelta;
    }
    if (this.rearWheel) {
      this.rearWheel.rotation.order = 'YXZ';
      this.rearWheel.rotation.x += wheelRotDelta;
    }

    // Dynamic Rider Posture (騎士重心動態移轉、風阻前傾與避震緩衝)
    if (this.rider) {
      this.rider.rotation.z = -this.rollAngle * 0.35;
      const speedTuck = speedKmH > 45 ? Math.min(0.09, (speedKmH - 45) / 100 * 0.12) : 0;
      const riderPitch = -this.suspensionPitch * 0.65 - (throttle > 0 ? 0.06 : 0) + (brake && !this.isPowerSliding ? 0.08 : 0) - speedTuck;
      this.rider.rotation.x = riderPitch;
      this.rider.position.x = -Math.sin(this.rollAngle) * 0.04;
      this.rider.position.y = 0.78 + engineVibeY * 0.35 + (this.suspensionY * 0.45);
    }

    // Drifting particles & smoke
    if (drift && Math.abs(this.speed) > 6) {
      this.emitTireSmoke(this.position);
      this.sound?.playBrakeSqueal();
    }

    // Dynamic Rainbow Neon Underglow Cycle (七彩孔雀跑馬燈動態流光)
    if (this.equippedUnderglow === 'rainbow') {
      this.underglowHue = ((this.underglowHue || 0) + dt * 0.75) % 1.0;
      const underglow = this.mesh?.getObjectByName?.('scooterUnderglow');
      if (underglow && underglow.visible) {
        const plane = underglow.getObjectByName('underglowPlane');
        const strip = underglow.getObjectByName('underglowStrip');
        if (plane && strip) {
          plane.material.color.setHSL(this.underglowHue, 1.0, 0.5);
          plane.material.opacity = 0.9;
          strip.material.color.setHSL(this.underglowHue, 1.0, 0.5);
          strip.material.emissive.setHSL(this.underglowHue, 1.0, 0.5);
          strip.material.emissiveIntensity = 2.5;
        }
      }
    }

    // 9. Update sound engine
    const brakeLamp = this.brakeLamp;
    const brakeGlow = this.brakeGlow;
    const braking = brake || (throttle < 0 && this.speed > 0.1);
    if (brakeLamp) brakeLamp.material.emissiveIntensity = braking ? 3.2 : 0.65;
    if (brakeGlow) brakeGlow.intensity = braking ? 2.6 : 0.7;
    const isBoosted = this.isNitro || this.apexBoostTimer > 0 || this.slipstreamTimer > 0;
    this.sound?.updateEngine(this.getSpeedKmH(), throttle > 0, this.isPowerSliding, isBoosted, this.equippedVehicle || 'cygnus');

    // 10. Update particle systems
    this.updateParticles(dt);
  }

  updateParticles(dt) {
    for (const p of this.tireParticles) {
      if (p.visible) {
        p.userData.life += dt;
        if (p.userData.life >= p.userData.maxLife) {
          p.visible = false;
        } else {
          p.position.addScaledVector(p.userData.vel, dt);
          p.material.opacity = (1 - p.userData.life / p.userData.maxLife) * 0.5;
        }
      }
    }

    for (const sp of this.sparkParticles) {
      if (sp.visible) {
        sp.userData.life += dt;
        if (sp.userData.life >= sp.userData.maxLife) {
          sp.visible = false;
        } else {
          sp.position.addScaledVector(sp.userData.vel, dt);
          sp.userData.vel.y -= 9.8 * dt;
        }
      }
    }

    for (const np of this.nitroParticles) {
      if (np.visible) {
        np.userData.life += dt;
        if (np.userData.life >= np.userData.maxLife) {
          np.visible = false;
        } else {
          np.position.addScaledVector(np.userData.vel, dt);
          np.scale.setScalar(1 - np.userData.life / np.userData.maxLife);
        }
      }
    }

    for (const wp of this.waterParticles) {
      if (wp.visible) {
        wp.userData.life += dt;
        if (wp.userData.life >= wp.userData.maxLife) {
          wp.visible = false;
        } else {
          wp.position.addScaledVector(wp.userData.vel, dt);
          wp.userData.vel.y -= 7.5 * dt;
          wp.material.opacity = (1 - wp.userData.life / wp.userData.maxLife) * 0.7;
        }
      }
    }

    for (const bp of this.backfireParticles) {
      if (bp.visible) {
        bp.userData.life += dt;
        if (bp.userData.life >= bp.userData.maxLife) {
          bp.visible = false;
        } else {
          bp.position.addScaledVector(bp.userData.vel, dt);
          bp.scale.setScalar((1 - bp.userData.life / bp.userData.maxLife) * 1.5);
        }
      }
    }
  }

  triggerApexBoost(duration = 1.2) {
    this.apexBoostTimer = duration;
    this.speed = Math.min(this.speed + 5.2, this.maxSpeed + 4.2);
    this.emitBackfire(this.position);
    this.emitNitroFlames(this.position);
    this.cameraShakeImpulse = Math.max(this.cameraShakeImpulse, 0.22);
    this.sound?.playDriftBoost?.();
    this.triggerHaptic([25, 15, 35]);
    if (this.onComboCallback) {
      this.onComboCallback('【極限壓車甩尾・出彎彈射推進！】', 450);
    }
  }

  triggerSlipstreamBoost(duration = 1.15) {
    this.slipstreamTimer = Math.max(this.slipstreamTimer, duration);
    this.speed = Math.min(this.speed + 2.8, this.maxSpeed + 3.5);
    this.cameraShakeImpulse = Math.max(this.cameraShakeImpulse, 0.14);
    this.sound?.playNearMissWhoosh?.();
    this.triggerHaptic([15]);
  }

  triggerNitro(duration = 5.0) {
    this.isNitro = true;
    this.nitroTimer = duration;
    this.sound?.speak('結冰水神力加持！氮氣全開！');
    if (this.onComboCallback) {
      this.onComboCallback('【結冰水神力加持】氮氣爆衝！', 1000);
    }
  }

  // Push the scooter out of a solid and react like a rider would: a hard
  // head-on hit crashes or stops dead, a glancing one slides along it.
  // (nx, nz) points from the solid towards the scooter. Returns true when the
  // heading was turned to slide along the surface.
  hitSolid(nx, nz, pen, forward, { soft = false } = {}) {
    this.position.x += nx * pen;
    this.position.z += nz * pen;

    const normalDot = (forward.x * nx + forward.z * nz) * Math.sign(this.speed);
    if (normalDot < -0.65 && Math.abs(this.speed) > 5) {
      if (Math.abs(this.speed) > 13 && !soft) {
        const impact = Math.abs(this.speed) / 16;
        this.triggerCrash(12);
        this.sound?.playCrash(impact);
        this.sound?.speak('碰！撞牆啦！');
      } else {
        // Stopped dead at low speed: a bump, not a wreck.
        this.sound?.playCrash(Math.abs(this.speed) / 16);
        this.speed = 0;
      }
      this.bumpJolt = 0.45;
    } else if (normalDot < -0.01 && Math.abs(this.speed) > 2) {
      // Glancing blow / wall slide: deflect heading along wall tangent, emit sparks, keep momentum
      const dot = forward.x * nx + forward.z * nz;
      const tx = forward.x - dot * nx;
      const tz = forward.z - dot * nz;
      let turned = false;
      if (tx * tx + tz * tz > 0.0001) {
        const tangentHeading = Math.atan2(tx, tz);
        const diff = Math.atan2(Math.sin(tangentHeading - this.heading), Math.cos(tangentHeading - this.heading));
        this.heading += Math.abs(diff) < 0.15 ? diff : diff * 0.78;
        forward.set(Math.sin(this.heading), 0, Math.cos(this.heading));
        turned = true;
      }
      if (!soft) this.emitGutterSparks(this.position);
      if (normalDot < -0.12) {
        this.bumpJolt = Math.max(this.bumpJolt, 0.16);
        this.cameraShakeImpulse = Math.max(this.cameraShakeImpulse, 0.14);
        if (this.wallScrapeCooldown <= 0) {
          this.speed *= 0.86;
          this.wallScrapeCooldown = 0.25;
          this.sound?.playWallScrape?.();
          this.triggerHaptic([18]);
        }
      }
      return turned;
    }
    return false;
  }

  // Moving solids (traffic, people) after they have moved this frame.
  collideBodies(solids) {
    if (!solids) return;
    solids.collect(this.position.x, this.position.z);
    const forward = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    solids.resolve(this.position, this.collisionRadius, hit => {
      // The resolver already moved us; hitSolid applies the push again, so undo it first.
      this.position.x -= hit.nx * hit.pen;
      this.position.z -= hit.nz * hit.pen;
      this.hitSolid(hit.nx, hit.nz, hit.pen, forward, { soft: hit.body.kind === 'person' });
    });
    if (this.mesh) this.mesh.position.x = this.position.x, this.mesh.position.z = this.position.z;
  }

  triggerCrash(knockbackForce = 12) {
    if (this.isCrashed || this.collisionCooldown > 0) return;
    // Standing still (waiting at a red light, handing over an order): traffic that
    // runs into the rider only jolts them. Stopping where you should is not a crash.
    if (Math.abs(this.speed) < 1) {
      this.collisionCooldown = 0.8;
      this.bumpJolt = 0.12;
      return;
    }
    if (this.divineWardCharges > 0) {
      this.divineWardCharges--;
      this.collisionCooldown = 1.2;
      this.bumpJolt = 0.15;
      this.sound?.playGeneralsGongCrash?.() || this.sound?.playTempleGong?.();
      this.sound?.speak?.('官將首護法辟邪！神盾抵擋劇烈撞擊！');
      if (this.onComboCallback) {
        this.onComboCallback(`【官將首護法辟邪】神將護體吸收強烈衝擊！剩餘護盾 ${this.divineWardCharges} 次！`, 500);
      }
      return;
    }
    if (this.hasMazuShield) {
      this.hasMazuShield = false;
      this.collisionCooldown = 1.2;
      this.bumpJolt = 0.2;
      this.sound?.playTempleGong?.();
      this.sound?.speak?.('松山媽祖庇佑！平安符消災解厄！');
      if (this.onComboCallback) {
        this.onComboCallback('【平安符顯靈】媽祖金光護體化解車禍！', 800);
      }
      return;
    }
    this.isCrashed = true;
    this.collisionCooldown = 1.6;
    this.crashTimer = 0;
    const force = knockbackForce * (this.crashResistance || 1.0);
    // How hard it sounds: the rider's own speed, or how hard whatever hit them shoves.
    const impact = Math.max(Math.abs(this.speed) / 16, knockbackForce / 17.5);
    this.speed = -force * 0.3; // bounce back
    this.rollAngle = (Math.random() > 0.5 ? 1 : -1) * (1.2 * (this.crashResistance || 1.0)); // fall sideways
    this.sound?.playCrash(impact);
    this.sound?.speak(Math.random() > 0.5 ? '幹！開車不看路喔！' : '看三小啦！');
  }

  getSpeedKmH() {
    return Math.abs(Math.round(this.speed * 3.6));
  }

  launchJump(upVel = 5.4) {
    if (this.isCrashed) return;
    this.airVelY = Math.max(this.airVelY, upVel);
    this.isAirborne = true;
  }

  getForwardVector() {
    return new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
  }

  reset(x = 0, z = 0, heading = 0) {
    this.position.set(x, 0, z);
    this.heading = heading;
    this.speed = 0;
    this.rollAngle = 0;
    this.isCrashed = false;
    this.smoothedSteer = 0;
    this.yawRate = 0;
    this.pitchAngle = 0;
    this.reverseHold = 0;
    this.collisionCooldown = 0;
    this.isWheelie = false;
    this.isPlateHidden = false;
    this.divineWardCharges = 0;
    this.wheelieTimer = 0;
    this.airY = 0;
    this.airVelY = 0;
    this.isAirborne = false;
    this.airTime = 0;
    this.isNitro = false;
    this.nitroTimer = 0;
    this.isOnGutter = false;
    this.isOnWetLine = false;
    this.wetDriftTimer = 0;
    this.isPowerSliding = false;
    this.driftChargeTimer = 0;
    this.driftSlipAngle = 0;
    this.apexBoostTimer = 0;
    this.slipstreamTimer = 0;
    this.launchBiteTimer = 0;
    this.wallScrapeCooldown = 0;
    this.bumpJolt = 0;
    this.lastBumpTail = 0;
    this.suspensionPitch = 0;
    if (this.brakeLamp) this.brakeLamp.material.emissiveIntensity = 0.65;
    if (this.brakeGlow) this.brakeGlow.intensity = 0.7;
    this.suspensionPitchVel = 0;
    this.suspensionY = 0;
    this.suspensionYVel = 0;
    this.longAccel = 0;
    this.prevSpeed = 0;
    this.cameraShakeImpulse = 0;
    this.onRumbleStrip = false;
    this.hornPressed = false;
    this.backfireTimer = 0;
    this.prevThrottle = 0;
    this.tireBoostTimer = 0;
    this.isTireBoosted = false;
    this.lastOnBump = false;
    this.lastOnPatch = false;
    this.inWestAlley = false;
    this.inEastAlley = false;
    this.windPushForce = 0;
    this.windCounterSteerTimer = 0;
    this.typhoonWindAwarded = false;
    this.isUnderShelter = false;
    this.shelterTimer = 0;
    this.shelterAwarded = false;
    this.particleGroup.children.forEach(p => { p.visible = false; });
    this.keys = {};
    this.mesh.position.copy(this.position);
    this.mesh.rotation.set(0, heading, 0);
  }

  updateVisualUpgrades(equipped, factory) {
    const cowl = this.mesh?.getObjectByName?.('scooterCowl');
    const seatBody = this.mesh?.getObjectByName?.('scooterSeatBody');
    const exhaust = this.mesh?.getObjectByName?.('scooterExhaust');
    const basket = this.mesh?.getObjectByName?.('scooterBasket');

    // 0. Custom GLTF/GLB Model Integration
    const vehicleId = equipped?.vehicle || 'cygnus';
    this.currentVehicleId = vehicleId;
    const existingCustom = this.mesh?.getObjectByName?.('customGlbModel');
    if (existingCustom) {
      this.mesh.remove(existingCustom);
    }

    if (modelLoader && this.mesh) {
      modelLoader.loadVehicle(vehicleId).then(customModel => {
        if (this.currentVehicleId !== vehicleId || !this.mesh) return;
        if (customModel) {
          customModel.name = 'customGlbModel';
          this.mesh.add(customModel);
          if (cowl) cowl.visible = false;
          if (seatBody) seatBody.visible = false;
          if (basket) basket.visible = false;
        } else {
          if (cowl) cowl.visible = true;
          if (seatBody) seatBody.visible = true;
        }
      }).catch(() => {});
    }

    // 1. Vehicle Paint and Aesthetics
    if (cowl && seatBody) {
      if (equipped.vehicle === 'haomai') {
        const matHaomai = new THREE.MeshStandardMaterial({ color: 0x1c2833, roughness: 0.65 });
        cowl.material = matHaomai;
        seatBody.material = matHaomai;
        if (basket) basket.visible = true;
      } else if (equipped.vehicle === 'vespa') {
        const matVespa = new THREE.MeshStandardMaterial({ color: 0xf5f5dc, roughness: 0.22, metalness: 0.35 });
        cowl.material = matVespa;
        seatBody.material = matVespa;
        if (basket) basket.visible = false;
      } else if (equipped.vehicle === 'many') {
        const matMany = new THREE.MeshStandardMaterial({ color: 0xd81b60, roughness: 0.28, metalness: 0.2 });
        cowl.material = matMany;
        seatBody.material = matMany;
        if (basket) basket.visible = false;
      } else if (equipped.vehicle === 'gas_tank') {
        const matGas = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.55 });
        cowl.material = matGas;
        seatBody.material = matGas;
        if (basket) basket.visible = false;
      } else if (equipped.vehicle === 'wolf125') {
        const matWolf = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.25, metalness: 0.5 });
        cowl.material = matWolf;
        seatBody.material = matWolf;
        if (basket) basket.visible = false;
      } else if (equipped.vehicle === 'breeze50') {
        const matBreeze = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.45 });
        cowl.material = matBreeze;
        seatBody.material = matBreeze;
        if (basket) basket.visible = true;
      } else {
        // Cygnus (Cyan/Teal standard)
        cowl.material = factory.materials.scooterBodyTeal;
        seatBody.material = factory.materials.scooterBodyTeal;
        if (basket) basket.visible = false;
      }
      // Each vehicle gets a distinct silhouette as well as a different finish.
      const shapes = {
        cygnus: [1, 1, 1, 1],
        haomai: [0.86, 1.08, 0.85, 0.94],
        vespa: [1.18, 1.05, 0.8, 1.12],
        many: [0.88, 0.9, 0.88, 0.9],
        gas_tank: [1.1, 1.02, 1.05, 1.15],
        wolf125: [0.82, 1.15, 1.25, 1.1],
        breeze50: [0.8, 0.85, 0.8, 0.85]
      };
      const shape = shapes[equipped.vehicle] || shapes.cygnus;
      cowl.scale.set(shape[0], shape[1], shape[2]);
      seatBody.scale.set(shape[3], 1, shape[3]);
      const fender = this.mesh.getObjectByName('scooterFender');
      if (fender) fender.material = cowl.material;

      // Toggle vehicle-specific 3D custom body kits (Cygnus / Haomai / Vespa / Many / Gas Tank / Wolf 125 / Breeze 50)
      const activeVehicleId = equipped.vehicle || 'cygnus';
      ['cygnus', 'haomai', 'vespa', 'many', 'gas_tank', 'wolf125', 'breeze50'].forEach((vid) => {
        const kit = this.mesh.getObjectByName(`vehicleKit_${vid}`);
        if (kit) kit.visible = (vid === activeVehicleId);
      });
      const seatCushion = this.mesh.getObjectByName('scooterSeatCushion');
      if (seatCushion && seatCushion.material?.color) {
        seatCushion.material = seatCushion.material.clone();
        seatCushion.material.color.setHex(activeVehicleId === 'vespa' ? 0x78350f : 0x1c1c1e);
      }

      // Update 3D rear cargo display
      if (this.mesh.setCargoVisual) {
        this.mesh.setCargoVisual(this.currentCargoType || 'boba', equipped.vehicle);
      }
    }

    // 2. Exhaust Pipe Visuals
    this.equippedExhaust = equipped.exhaust || 'stock';
    if (exhaust) {
      if (equipped.exhaust === 'white_iron') {
        exhaust.material = factory.materials.chrome;
        exhaust.scale.set(1.2, 1.2, 1.2);
      } else {
        exhaust.material = factory.materials.blackPlastic;
        exhaust.scale.set(1.0, 1.0, 1.0);
      }
    }

    // 3. Mudguard Decal Swapping (擋泥板女神貼紙即時換裝)
    if (equipped.mudguard && factory?.updateScooterMudguard) {
      factory.updateScooterMudguard(this.mesh, equipped.mudguard);
      this.equippedMudguard = equipped.mudguard;
      this.mudguardMesh = this.mesh.getObjectByName('scooterMudguard');
    }

    // 4. Character Outfit Styling (外送員潮流打扮換裝)
    if (equipped.outfit && factory?.updateRiderOutfit) {
      factory.updateRiderOutfit(this.mesh, equipped.outfit);
      this.equippedOutfit = equipped.outfit;
    }

    // 5. VIP Neon Underglow Styling (底盤霓虹氣氛燈)
    if (equipped.underglow) {
      this.setUnderglow(equipped.underglow);
    }
  }

  setCargoType(cargoType) {
    this.currentCargoType = cargoType;
    if (this.mesh.setCargoVisual) {
      this.mesh.setCargoVisual(this.currentCargoType, this.equippedVehicle || 'cygnus');
    }
  }

  // Handlebar GPS Delivery Navigator (機車龍頭外送導航即時轉向儀)
  // `hint` ({ arrow, text }) is the street route's next turn; without it the
  // screen falls back to the straight-line bearing.
  updateGpsNavigation(targetPos, targetName = '外送顧客', hint = null) {
    const phoneMount = this.steeringStem?.getObjectByName('phoneMount') || this.mesh?.getObjectByName('phoneMount');
    if (!phoneMount) return;
    const ud = phoneMount.userData;
    if (!ud) return;

    let distMeters = 0;
    let arrow = '↑';
    let dirText = '保持直行';

    if (targetPos) {
      const dx = targetPos.x - this.position.x;
      const dz = targetPos.z - this.position.z;
      distMeters = Math.round(Math.hypot(dx, dz));

      const targetAngle = Math.atan2(dx, dz);
      let diff = targetAngle - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      if (distMeters < 12) {
        arrow = '📍';
        dirText = '即將抵達！';
      } else if (Math.abs(diff) > Math.PI * 0.72) {
        arrow = '↩';
        dirText = '找路口迴轉';
      } else if (diff < -0.6) {
        // Heading rises when turning left (A), so a negative diff is on the rider's right.
        arrow = '↱';
        dirText = '前方右轉';
      } else if (diff > 0.6) {
        arrow = '↰';
        dirText = '路口待轉';
      } else {
        arrow = '↑';
        dirText = '保持直行';
      }
      if (hint && distMeters >= 12) {
        arrow = hint.arrow;
        dirText = hint.text;
      }
    } else {
      arrow = '🛵';
      dirText = '等待接單中';
      distMeters = 0;
    }

    ud.currentArrow = arrow;
    ud.currentDist = distMeters;
    ud.currentText = dirText;

    if (ud.lastArrow === arrow && ud.lastDist === distMeters && ud.lastText === dirText) {
      return;
    }
    ud.lastArrow = arrow;
    ud.lastDist = distMeters;
    ud.lastText = dirText;

    if (!ud.canvas) return;
    const ctx = ud.canvas.getContext?.('2d');
    if (!ctx) return;

    // Redraw GPS Delivery Navigator UI on 128x224 Canvas
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 128, 224);

    // Top Green Status Header
    ctx.fillStyle = '#059669';
    ctx.fillRect(0, 0, 128, 38);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ 蜂鳥外送 GPS', 64, 24);

    // Big Turn-by-Turn Indicator Card
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(8, 46, 112, 100);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 46, 112, 100);

    // Big Bold Glowing Directional Arrow
    ctx.fillStyle = '#00f0ff';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(arrow, 64, 102);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(dirText, 64, 134);

    // Distance & Customer Bottom Bar
    ctx.fillStyle = '#ffb703';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(distMeters > 0 ? `${distMeters} m` : '---', 64, 175);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    const shortName = (targetName || '送餐地點').substring(0, 7);
    ctx.fillText(`📍 ${shortName}`, 64, 204);

    if (ud.texture) ud.texture.needsUpdate = true;
  }
}

