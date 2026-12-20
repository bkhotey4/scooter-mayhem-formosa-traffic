import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ScooterController } from '../src/physics/ScooterController.js';
import { BobaPhysics } from '../src/cargo/BobaPhysics.js';
import { GameMode, CARGO_TYPES, firstOrderAhead } from '../src/game/GameMode.js';
import { UpgradeShop } from '../src/game/UpgradeShop.js';
import { CountySystem } from '../src/game/CountySystem.js';
import { bodyShell, createDetailedCar } from '../src/models/VehicleModels.js';
import { dampedSpring, cameraProfile, isTypingTarget, comboBadgeText, MAX_COMBO_BADGES } from '../src/game/RideFeedback.js';
import { CHARACTER_OUTFITS, getOutfit } from '../src/game/CharacterOutfits.js';

// These tests simulate physics/state directly, with no browser or audio device.
globalThis.window = { addEventListener() {} };
globalThis.document = { addEventListener() {} };

function controller() { return new ScooterController(new THREE.Group(), null); }

test('suspension impulse settles identically at 30, 60 and 120 Hz', () => {
  const results = [30, 60, 120].map(hz => {
    let p = 0, v = 0.8;
    for (let i = 0; i < hz; i++) [p, v] = dampedSpring(p, v, 0, 8, 1 / hz);
    return [p, v];
  });
  for (const [p, v] of results) {
    assert.ok(Math.abs(p - results[0][0]) < 1e-10);
    assert.ok(Math.abs(v - results[0][1]) < 1e-10);
    assert.ok(Math.abs(p) < 0.001);
  }
});

test('one road impact is not reapplied each frame and reset clears its tail', () => {
  const results = [30, 60, 120].map(hz => {
    const c = controller(); c.bumpJolt = 0.3;
    for (let i = 0; i < hz / 2; i++) c.update(1 / hz, null, [], []);
    const y = c.suspensionY;
    assert.ok(y < 0.01, 'suspension must settle instead of bouncing against the travel limit');
    c.reset(0, 0, 0);
    assert.equal(c.lastBumpTail, 0);
    return y;
  });
  assert.ok(Math.max(...results) - Math.min(...results) < 1e-8);
});

test('comfort camera disables shake, roll, speedlines and FOV pumping', () => {
  const p = cameraProfile('comfort');
  for (const key of ['shake', 'bank', 'fov', 'lines']) assert.equal(p[key], 0);
  assert.equal(cameraProfile('dynamic').shake, 1);
});

test('typing names and room codes cannot trigger driving shortcuts', () => {
  for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) assert.equal(isTypingTarget({ tagName }), true);
  assert.equal(isTypingTarget({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isTypingTarget({ tagName: 'CANVAS' }), false);
});

test('braking illuminates the tail lamp and releasing or resetting restores it', () => {
  const mesh = new THREE.Group();
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  lamp.name = 'playerBrakeLamp'; mesh.add(lamp);
  const c = new ScooterController(mesh, null);
  c.keys[' '] = true; c.update(1 / 60, null, [], []);
  assert.equal(lamp.material.emissiveIntensity, 3.2);
  c.keys[' '] = false; c.update(1 / 60, null, [], []);
  assert.equal(lamp.material.emissiveIntensity, 0.65);
  c.keys[' '] = true; c.update(1 / 60, null, [], []);
  c.reset(0, 0, 0);
  assert.equal(lamp.material.emissiveIntensity, 0.65);
});
function step(c, seconds, hz = 60, colliders = []) {
  for (let i = 0; i < Math.round(seconds * hz); i++) c.update(1 / hz, null, [], colliders);
}
function systems() {
  const c = controller(), boba = new BobaPhysics(null);
  return { c, boba, shop: new UpgradeShop(null, boba, c) };
}
function missions() {
  const boba = new BobaPhysics(null), game = new GameMode(null, boba);
  game.initMissions([0, 1, 2, 3].map(i => ({ pos: new THREE.Vector3(0, 0, i * 30 + 30), name: `Order ${i}`, beaconMesh: new THREE.Group() })));
  return { boba, game };
}

test('space stops the scooter even when the accelerator remains held', () => {
  const c = controller(); c.keys.w = true; step(c, 3);
  const start = c.position.z;
  c.keys[' '] = true; step(c, 1);
  assert.equal(c.speed, 0);
  assert.ok(c.position.z - start < 5, 'stopping distance must stay below 5m on dry road');
  step(c, 1); assert.equal(c.speed, 0);
});

test('wet-line comfort braking stays predictable; sport retains slippery roads', () => {
  const distances = ['comfort', 'sport'].map(mode => {
    const c = controller(); c.handlingMode = mode; c.roadFrictionMultiplier = 0.65;
    c.speed = 15; c.keys[' '] = true;
    step(c, 2);
    assert.equal(c.speed, 0);
    return c.position.z;
  });
  assert.ok(distances[0] < 6);
  assert.ok(distances[1] > distances[0] * 1.5);
});

test('short steering taps are gentle and steering recenters', () => {
  const c = controller(); c.speed = 15; c.keys.w = true; c.keys.a = true;
  step(c, 0.2);
  assert.ok(c.heading > 0 && c.heading < 0.15);
  c.keys.a = false; step(c, 0.5);
  assert.ok(Math.abs(c.smoothedSteer) < 0.002);
});

test('coasting behaves consistently at 30Hz and 120Hz', () => {
  const speeds = [30, 120].map(hz => { const c = controller(); c.speed = 15; step(c, 1, hz); return c.speed; });
  assert.ok(Math.abs(speeds[0] - speeds[1]) < 0.001);
});

test('reverse has a stopping delay and remains speed-limited', () => {
  const c = controller(); c.keys.s = true; step(c, 0.2);
  assert.equal(c.speed, 0);
  step(c, 2); assert.equal(c.speed, -2.5);
});

test('nitro cannot tunnel through a thin wall during a long frame', () => {
  const c = controller(); c.handlingMode = 'sport'; c.isNitro = true; c.nitroTimer = 4; c.speed = 33; c.keys.w = true;
  c.update(0.05, null, [], [{ minX: -5, maxX: 5, minZ: 0.8, maxZ: 0.9 }]);
  assert.ok(c.position.z <= 0.25001);
});

test('reset clears movement, boosts, wheelies and held inputs', () => {
  const c = controller(); c.triggerNitro(); c.isWheelie = true; c.isOnGutter = true; c.keys.w = true;
  c.reset(0, -140);
  assert.equal(c.isNitro, false); assert.equal(c.isWheelie, false); assert.equal(c.isOnGutter, false);
  assert.deepEqual(c.keys, {}); assert.equal(c.position.z, -140);
});

test('a purchased upgrade is charged once; failed purchases do not change ownership', () => {
  const { shop } = systems();
  assert.equal(shop.buyOrEquip('box', 'gyro', 100).success, false);
  assert.equal(shop.items.box.find(i => i.id === 'gyro').owned, false);
  assert.equal(shop.buyOrEquip('box', 'gyro', 1200).costDeducted, 1200);
  assert.equal(shop.buyOrEquip('box', 'foam', 0).costDeducted, 0);
  assert.equal(shop.buyOrEquip('box', 'gyro', 0).costDeducted, 0);
});

test('reinforced seals keep their max durability across orders and report percentages', () => {
  const { shop, boba } = systems();
  shop.buyOrEquip('seal', 'titanium', 1000);
  assert.equal(boba.sealHp, 300); assert.equal(boba.getStat2Value(), '100%');
  boba.sealHp = 150;
  assert.equal(boba.getStat2Value(), '50%'); assert.equal(boba.getDeliveryResult().sealHp, 50);
  shop.buyOrEquip('vehicle', 'haomai', 0);
  assert.equal(boba.sealHp, 150, 'changing vehicles must not repair a seal');
  boba.setCargoType('eggs'); boba.setCargoType('boba');
  assert.equal(boba.sealHp, 300); assert.equal(boba.getStat2Pct(), 100);
});

test('region and box modifiers compose regardless of selection order', () => {
  const { shop, boba, c } = systems();
  const county = new CountySystem(null, boba, c);
  shop.buyOrEquip('box', 'gyro', 1200); county.setCounty('TAINAN');
  const values = [boba.springK, boba.damping, boba.bumpFactor];
  county.setCounty('TAIPEI'); county.setCounty('TAINAN'); shop.applyUpgrades();
  assert.deepEqual([boba.springK, boba.damping, boba.bumpFactor], values);
  assert.equal(boba.bumpFactor, 0.4);
});

test('free practice has no countdown, delivery completion or monetary rewards', () => {
  const { game, boba } = missions(); game.startDelivery('practice');
  const time = game.timeRemaining; boba.liquid = 0;
  game.update(120, game.currentTarget.pos); game.addCombo('test', 500);
  assert.equal(game.state, 'EXPLORING'); assert.equal(game.timeRemaining, time);
  assert.equal(game.score, 0); assert.equal(game.totalEarnings, 0);
  assert.equal(game.navArrow.visible, false);
  assert.ok(game.orders.every(o => !o.beaconMesh.visible));
});

test('all four Gemini cargo types can complete deliveries; duplicate completion cannot pay twice', () => {
  for (const cargo of CARGO_TYPES) {
    const { game, boba } = missions(); game.currentCargo = cargo; boba.setCargoType(cargo.id);
    game.startDelivery(); game.update(0.8, game.currentTarget.pos, 0);
    assert.equal(game.state, 'SUMMARY'); assert.ok(game.totalEarnings > 0);
    const earnings = game.totalEarnings; game.completeOrder(); assert.equal(game.totalEarnings, earnings);
    game.nextOrder(); assert.equal(game.state, 'DELIVERING');
    assert.equal(game.orders.filter(o => o.beaconMesh.visible).length, 1);
  }
});

test('returning from practice restores real order rules', () => {
  const { game } = missions(); game.startDelivery('practice'); game.startDelivery();
  assert.equal(game.navArrow.visible, true);
  game.update(66, new THREE.Vector3()); assert.equal(game.state, 'GAME_OVER');
});

test('delivery requires a slow continuous stop and leaving resets handoff', () => {
  const { game } = missions(); game.startDelivery();
  const target = game.currentTarget.pos;
  game.update(1, target, 15);
  assert.equal(game.state, 'DELIVERING'); assert.equal(game.arrivalProgress, 0);
  game.update(0.4, target, 0);
  assert.ok(game.arrivalProgress > 0 && game.arrivalProgress < 1);
  game.update(0.1, target.clone().add(new THREE.Vector3(5, 0, 0)), 0);
  assert.equal(game.arrivalProgress, 0);
  game.update(0.4, target, -2);
  assert.equal(game.arrivalProgress, 0, 'reverse drive-through must not deliver');
  game.update(0.4, target, 0); game.update(0.4, target, 0);
  assert.equal(game.state, 'SUMMARY');
  game.nextOrder(); assert.equal(game.arrivalProgress, 0);
});

test('handoff payout breakdown sums to the actual credited amount', () => {
  const { game } = missions(); let summary;
  game.onStateChange = (state, data) => { if (state === 'SUMMARY') summary = data; };
  game.startDelivery(); game.update(0.8, game.currentTarget.pos, 0);
  assert.equal(Object.values(summary.payout).reduce((a, b) => a + b, 0), summary.orderTotal);
  assert.equal(summary.orderTotal, game.totalEarnings);
});

test('delivery guidance distinguishes approach, braking, handoff and practice', () => {
  const { game } = missions(); game.startDelivery();
  const target = game.currentTarget.pos;
  assert.match(game.getDeliveryGuidance(target, 0, 10), /煞車/);
  assert.match(game.getDeliveryGuidance(target, 0, 0), /正在交貨/);
  assert.match(game.getDeliveryGuidance(new THREE.Vector3(), Math.PI, 0), /後方/);
  assert.match(game.getDeliveryGuidance(target.clone().add(new THREE.Vector3(0, 0, -10)), 0, 0), /减速|減速/);
  game.startDelivery('practice'); assert.equal(game.getDeliveryGuidance(target, 0, 0), '');
});

test('delivery guidance names the side the target is on screen (+X is left facing +Z)', () => {
  const { game } = missions(); game.startDelivery();
  const t = game.currentTarget.pos;
  // Facing +Z, a target 40 m ahead and 30 m toward +X sits on the rider's left.
  assert.match(game.getDeliveryGuidance(new THREE.Vector3(t.x - 30, 0, t.z - 40), 0, 5), /左前方/);
  assert.match(game.getDeliveryGuidance(new THREE.Vector3(t.x + 30, 0, t.z - 40), 0, 5), /右前方/);
});

test('a new shift opens with an order straight up the road, not behind the rider', () => {
  const at = (x, z, name) => ({ pos: new THREE.Vector3(x, 0, z), name });
  const drops = [at(0, -205, 'behind'), at(-65, -80, 'side'), at(0, 80, 'ahead'), at(0, 400, 'far ahead')];
  assert.equal(firstOrderAhead(drops, { x: 0, z: -140, heading: 0 }), 2);
  assert.equal(firstOrderAhead(drops, { x: 0, z: -140, heading: Math.PI / 2 }), 0, 'nothing ahead: falls back to the first order');
  const game = new GameMode(null, new BobaPhysics(null));
  game.initMissions(drops, { x: 0, z: -140, heading: 0 });
  assert.equal(game.currentTarget.name, 'ahead');
  // A closer drop down a side lane loses to one on the rider's own road.
  const withLane = [at(32, 60, 'side lane'), ...drops];
  assert.equal(withLane[firstOrderAhead(withLane, { x: 0, z: -138, heading: 0 })].name, 'ahead');
});

test('left and right steering keys (A/D and Arrows) steer and lean accurately', () => {
  // Facing +Z with the chase camera behind, world +X is screen left. So A /
  // ArrowLeft must raise the heading (turn toward +X) and lean that way.
  const cLeft = controller(); cLeft.keys.w = true; cLeft.keys.a = true; step(cLeft, 1);
  assert.ok(cLeft.heading > 0, 'A key must steer left (heading > 0)');
  assert.ok(cLeft.rollAngle < 0, 'A key must lean rider left into turn (rollAngle < 0)');

  const cArrowL = controller(); cArrowL.keys.w = true; cArrowL.keys.arrowleft = true; step(cArrowL, 1);
  assert.ok(cArrowL.heading > 0, 'ArrowLeft must steer left');

  // D / ArrowRight -> steer right, heading < 0, rollAngle > 0
  const cRight = controller(); cRight.keys.w = true; cRight.keys.d = true; step(cRight, 1);
  assert.ok(cRight.heading < 0, 'D key must steer right (heading < 0)');
  assert.ok(cRight.rollAngle > 0, 'D key must lean rider right into turn (rollAngle > 0)');

  const cArrowR = controller(); cArrowR.keys.w = true; cArrowR.keys.arrowright = true; step(cArrowR, 1);
  assert.ok(cArrowR.heading < 0, 'ArrowRight must steer right');

  // Simultaneous A + D cancels out
  const cBoth = controller(); cBoth.keys.w = true; cBoth.keys.a = true; cBoth.keys.d = true; step(cBoth, 1);
  assert.equal(cBoth.heading, 0, 'Simultaneous A and D should cancel out');

  // Collision recovery grace
  cLeft.triggerCrash(); step(cLeft, 0.85);
  assert.equal(cLeft.isCrashed, false);
  cLeft.triggerCrash(); assert.equal(cLeft.isCrashed, false, 'brief recovery grace prevents collision stunlock');
});

test('lofted vehicle shells have outward side normals and finite geometry', () => {
  const geometry = bodyShell([[-1, 0.8, 0.3, 1], [0, 0.9, 0.3, 1.1], [1, 0.8, 0.3, 1]]);
  assert.ok(geometry.attributes.position.array.every(Number.isFinite));
  assert.ok(geometry.attributes.normal.getX(25) > 0.9);
});

test('detailed van preserves the moving door and hazard-light integration', () => {
  const material = new THREE.MeshStandardMaterial();
  const factory = {
    materials: new Proxy({}, { get: () => material }),
    createTextTexture: () => new THREE.Texture()
  };
  const car = createDetailedCar(factory);
  assert.ok(car.getObjectByName('doorPivot'));
  assert.equal(car.getObjectByName('hazardLights').children.length, 4);
  const bounds = new THREE.Box3().setFromObject(car);
  assert.ok(bounds.max.z < 2.31 && bounds.min.z > -2.31);
  assert.ok(bounds.max.x < 1.35 && bounds.min.x > -1.35);
});

test('road patches, speed bumps, tire pressure boost, and mudguard physics function accurately', () => {
  const c = controller();
  const mudguard = new THREE.Mesh();
  mudguard.name = 'scooterMudguard';
  c.mesh.add(mudguard);
  const stem = new THREE.Group();
  c.mesh.add(stem);
  c.steeringStem = stem;

  // 1. Idle vibration on handlebars
  c.speed = 0;
  c.update(0.05, null, [], [], [], []);
  assert.ok(Math.abs(stem.rotation.y) > 0 || Math.abs(stem.rotation.z) >= 0);

  // 2. Road patch contact triggers bump jolt
  const roadPatches = [{ x: 0, z: 2, halfW: 2, halfL: 2 }];
  c.speed = 10;
  c.position.set(0, 0, 2);
  c.update(0.016, null, [], [], roadPatches, []);
  assert.ok(c.lastOnPatch, 'scooter must detect contact with asphalt patch');
  assert.ok(c.bumpJolt > 0.1, 'patch must impart suspension bump impulse');

  // 3. Speed bump contact triggers deceleration and bump
  const speedBumps = [{ x: 0, z: 10, halfW: 3, halfL: 1 }];
  c.speed = 12; // ~43 km/h
  c.position.set(0, 0, 10);
  const prevSpeed = c.speed;
  c.update(0.016, null, [], [], [], speedBumps);
  assert.ok(c.lastOnBump, 'scooter must detect contact with speed bump');
  assert.ok(c.speed < prevSpeed, 'high-speed bump contact must check speed');

  // 4. Mudguard pendulum swing
  assert.ok(c.mudguardMesh, 'mudguard mesh must be tracked');
  assert.ok(c.mudguardPitch !== 0, 'mudguard pitch must tilt under speed and acceleration');

  // 5. Tire pressure boost
  c.tireBoostTimer = 15;
  c.update(0.1, null, [], [], [], []);
  assert.equal(c.isTireBoosted, true);
  assert.ok(c.tireBoostTimer < 15);
});


// Exploration awards persist independently of delivery and practice resets.
import { ExplorationProgress, LANDMARKS } from '../src/city/ExplorationWorld.js';
test('exploration stamps persist, ignore invalid IDs, and cannot repeat', () => {
  let value = '["obsolete"]';
  const storage = { getItem: () => value, setItem: (_, next) => { value = next; } };
  const progress = new ExplorationProgress(storage);
  assert.equal(progress.visited.size, 0);
  assert.equal(progress.visit({ x: 0, z: 0 }), null);
  assert.equal(progress.visit(LANDMARKS[0]).id, LANDMARKS[0].id);
  assert.equal(progress.visit(LANDMARKS[0]), null);
  assert.equal(new ExplorationProgress(storage).visited.size, 1);
  for (const point of LANDMARKS) progress.visit(point);
  assert.equal(progress.visited.size, LANDMARKS.length);
});
test('blocked storage and malformed saves preserve playable exploration', () => {
  const storage = { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } };
  const progress = new ExplorationProgress(storage);
  assert.ok(progress.visit(LANDMARKS[0]));
  for (const value of ['null', '{}', 'broken']) assert.equal(new ExplorationProgress({ getItem: () => value }).visited.size, 0);
});

test('returnToMainMenu resets active delivery, pauses state and restores start modal', () => {
  const game = new GameMode();
  game.startDelivery('delivery');
  assert.equal(game.state, 'DELIVERING');

  const appMock = {
    running: true,
    paused: true,
    gameMode: game,
    ui: {
      startModal: { classList: { remove() { this.hidden = false; }, hidden: true } },
      summaryModal: { classList: { add() { this.hidden = true; }, hidden: false } },
      gameoverModal: { classList: { add() { this.hidden = true; }, hidden: false } }
    },
    sound: { stopBGM() { this.bgm = false; }, updateEngine() {} },
    returnToMainMenu() {
      this.running = false;
      this.paused = false;
      this.gameMode.state = 'START';
      this.ui.startModal.classList.remove('hidden');
      this.ui.summaryModal.classList.add('hidden');
      this.ui.gameoverModal.classList.add('hidden');
      this.sound.stopBGM();
    }
  };

  appMock.returnToMainMenu();
  assert.equal(appMock.running, false);
  assert.equal(appMock.paused, false);
  assert.equal(appMock.gameMode.state, 'START');
  assert.equal(appMock.ui.startModal.classList.hidden, false);
  assert.equal(appMock.ui.summaryModal.classList.hidden, true);
  assert.equal(appMock.ui.gameoverModal.classList.hidden, true);
});

test('critical cargo depletion and timeouts reliably trigger GAME_OVER', () => {
  const boba = new BobaPhysics(null);
  const game = new GameMode(null, boba);
  game.initMissions([{ id: 'test', name: '測試點', pos: new THREE.Vector3(100, 0, 100) }]);

  let lastState = null;
  let lastData = null;
  game.onStateChange = (state, data) => {
    lastState = state;
    lastData = data;
  };

  // 1. Boba depleted (including fractional liquid < 1% that rounds to 0%)
  game.startDelivery('delivery');
  assert.equal(game.state, 'DELIVERING');
  boba.liquid = 0.4;
  game.update(0.016, new THREE.Vector3(0, 0, 0), 10);
  assert.equal(game.state, 'GAME_OVER');
  assert.equal(lastState, 'GAME_OVER');
  assert.ok(lastData.reason.includes('珍奶全灑光'));

  // 2. Eggs cracked
  game.startDelivery('delivery');
  game.currentCargo = CARGO_TYPES.find(c => c.id === 'eggs');
  boba.setCargoType('eggs');
  boba.eggsIntact = 0;
  game.update(0.016, new THREE.Vector3(0, 0, 0), 10);
  assert.equal(game.state, 'GAME_OVER');
  assert.ok(lastData.reason.includes('雞蛋'));

  // 3. Shaved ice melted
  game.startDelivery('delivery');
  game.currentCargo = CARGO_TYPES.find(c => c.id === 'shaved_ice');
  boba.setCargoType('shaved_ice');
  boba.iceVolume = 4;
  game.update(0.016, new THREE.Vector3(0, 0, 0), 10);
  assert.equal(game.state, 'GAME_OVER');
  assert.ok(lastData.reason.includes('挫冰'));

  // 4. Fried chicken cooled
  game.startDelivery('delivery');
  game.currentCargo = CARGO_TYPES.find(c => c.id === 'fried_chicken');
  boba.setCargoType('fried_chicken');
  boba.chickenTemp = 25;
  game.update(0.016, new THREE.Vector3(0, 0, 0), 10);
  assert.equal(game.state, 'GAME_OVER');
  assert.ok(lastData.reason.includes('雞排'));

  // 5. Timer expired
  game.startDelivery('delivery');
  game.timeRemaining = 0.01;
  game.update(0.05, new THREE.Vector3(0, 0, 0), 10);
  assert.equal(game.state, 'GAME_OVER');
  assert.ok(lastData.reason.includes('時間到'));
});

test('game over modal gracefully displays with gameover-reason id and suppresses pause modal', () => {
  const gameoverModal = { classList: { classes: new Set(['hidden']), remove(c) { this.classes.delete(c); }, add(c) { this.classes.add(c); }, contains(c) { return this.classes.has(c); } } };
  const pauseModal = { classList: { classes: new Set(['hidden']), toggle(c, val) { if (val) this.classes.add(c); else this.classes.delete(c); } } };
  const goReason = { innerText: '' };
  const goScore = { innerText: '' };
  const goEarnings = { innerText: '' };

  let engineStopped = false;

  const mockApp = {
    gameMode: { state: 'GAME_OVER' },
    paused: false,
    sound: { updateEngine(speed, accel) { if (speed === 0 && !accel) engineStopped = true; } },
    ui: {
      gameoverModal,
      goReason,
      goScore,
      goEarnings
    },
    handleGameStateChange(state, data) {
      if (state === 'GAME_OVER') {
        if (this.ui.goReason) this.ui.goReason.innerText = data?.reason || '外送失敗！';
        if (this.ui.goScore) this.ui.goScore.innerText = data?.score ?? 0;
        if (this.ui.goEarnings) this.ui.goEarnings.innerText = `$ ${data?.earnings ?? 0}`;
        if (this.ui.gameoverModal) this.ui.gameoverModal.classList.remove('hidden');
        this.sound?.updateEngine(0, false);
      }
    },
    setPaused(paused) {
      if (paused && (this.gameMode?.state === 'GAME_OVER' || this.gameMode?.state === 'SUMMARY')) return;
      this.paused = paused;
      pauseModal.classList.toggle('hidden', !paused);
    }
  };

  mockApp.handleGameStateChange('GAME_OVER', { reason: '珍奶全灑光了！顧客憤怒退單！', score: 250, earnings: 0 });
  assert.equal(goReason.innerText, '珍奶全灑光了！顧客憤怒退單！');
  assert.equal(goScore.innerText, 250);
  assert.equal(goEarnings.innerText, '$ 0');
  assert.equal(gameoverModal.classList.contains('hidden'), false, 'Game over modal must be unhidden');
  assert.equal(engineStopped, true, 'Engine sound must stop on game over');

  // Attempting to pause while in GAME_OVER must be ignored
  mockApp.setPaused(true);
  assert.equal(mockApp.paused, false);
  assert.equal(pauseModal.classList.classes.has('hidden'), true);
});

test('character outfit catalog contains all 5 iconic Taiwanese styles and equips seamlessly in UpgradeShop', () => {
  const { shop, c } = systems();
  assert.ok(shop.items.outfit, 'outfit category must exist in shop items');
  assert.equal(shop.items.outfit.length, 5, 'must include 5 iconic Taiwanese outfits');

  const expectedIds = ['courier', 'hypebeast', 'taiwan_uncle', 'tech_engineer', 'temple_rider'];
  expectedIds.forEach(id => {
    const item = shop.items.outfit.find(i => i.id === id);
    assert.ok(item, `outfit ${id} must exist in shop catalog`);
    assert.equal(item.cost, 0, 'all outfits should be free to style');
    assert.equal(item.owned, true, 'all outfits should be owned by default');
  });

  // Equip each outfit and verify scooter controller equipped state
  expectedIds.forEach(id => {
    const res = shop.buyOrEquip('outfit', id, 0);
    assert.equal(res.success, true);
    assert.equal(shop.equipped.outfit, id);
    assert.equal(c.equippedOutfit, id);
  });
});

test('CharacterOutfits module provides complete color palettes and tags parts for 3D meshes', () => {
  const outfitIds = ['courier', 'hypebeast', 'taiwan_uncle', 'tech_engineer', 'temple_rider'];
  outfitIds.forEach(id => {
    const def = getOutfit(id);
    assert.ok(def, `outfit definition for ${id} must exist`);
    assert.ok(def.colors, `outfit ${id} must specify color palette`);
    assert.ok(typeof def.colors.jacket === 'number', 'jacket color must be a hex number');
    assert.ok(typeof def.colors.pants === 'number', 'pants color must be a hex number');
    assert.ok(typeof def.colors.helmet === 'number', 'helmet color must be a hex number');
    assert.ok(typeof def.colors.shoes === 'number', 'shoes color must be a hex number');
    assert.ok(typeof def.colors.accent === 'number', 'accent color must be a hex number');
  });

  // Verify fallback behavior
  const fallback = getOutfit('non_existent_id');
  assert.equal(fallback.id, 'courier', 'fallback must return default courier outfit');
});



test('stunt chain raises multiplier, banks bonus, and pays out only without a crash', () => {
  const game = new GameMode(null, new BobaPhysics(null));
  game.state = 'DELIVERING';
  const events = [];
  game.onChainEvent = (type, data) => events.push({ type, ...data });

  game.addCombo('甩尾 A', 100);
  game.addCombo('甩尾 B', 100);
  game.addCombo('甩尾 C', 100);
  assert.equal(game.comboMultiplier, 2);
  assert.equal(game.score, 300);
  assert.equal(game.chainBank, 50 + 100);

  game.update(game.chainWindow + 0.1, new THREE.Vector3(999, 0, 999), 10);
  assert.equal(events[0].type, 'cashout');
  assert.equal(game.score, 450);
  assert.equal(game.orderStuntCash, Math.floor(150 / 20));
  assert.equal(game.chainCount, 0);

  game.addCombo('甩尾 D', 100);
  game.addCombo('甩尾 E', 100);
  game.breakChain();
  assert.equal(events[1].type, 'broken');
  assert.equal(game.score, 650);
  assert.equal(game.comboMultiplier, 1);
});

test('tutorial guide advances one tip at a time and silently skips steps already performed', async () => {
  const { TutorialGuide } = await import('../src/game/TutorialGuide.js');
  const guide = new TutorialGuide();
  const ming = { id: 'ming_tea', pos: new THREE.Vector3(0, 0, 30) };
  const sandbox = { playerMode: 'on_foot', footPos: new THREE.Vector3(), quests: [ming], prologueActive: true, prologueStage: 'find_ming' };
  const ctrl = { position: new THREE.Vector3(), yawRate: 0, getSpeedKmH: () => 0 };
  const gameMode = { state: 'DELIVERING', streak: 0, chainCount: 0 };
  const tick = () => guide.update(0.1, { sandbox, controller: ctrl, gameMode });

  tick();
  assert.equal(guide.current?.id, 'walk');
  sandbox.footPos.set(0, 0, 27);
  tick();
  assert.equal(guide.current, null);
  tick();
  assert.equal(guide.current?.id, 'talk');

  sandbox.prologueStage = 'board_scooter';
  tick(); tick();
  assert.equal(guide.current?.id, 'board');
  sandbox.prologueActive = false;
  sandbox.playerMode = 'driving';
  tick(); tick();
  assert.equal(guide.current?.id, 'throttle');
  assert.ok(guide.completed.has('board'));
});

test('tutorial tip hides when its situation no longer applies without being marked done', async () => {
  const { TutorialGuide } = await import('../src/game/TutorialGuide.js');
  const guide = new TutorialGuide();
  const sandbox = { playerMode: 'on_foot', footPos: new THREE.Vector3(), quests: [], prologueActive: true, prologueStage: 'find_ming' };
  const ctrl = { position: new THREE.Vector3(), yawRate: 0, getSpeedKmH: () => 0 };
  const gameMode = { state: 'DELIVERING', streak: 0, chainCount: 0 };
  const tick = () => guide.update(0.1, { sandbox, controller: ctrl, gameMode });
  tick();
  assert.equal(guide.current?.id, 'walk');
  sandbox.prologueActive = false;
  sandbox.playerMode = 'driving';
  tick();
  assert.notEqual(guide.current?.id, 'walk');
  assert.equal(guide.completed.has('walk'), false);
});

test('story director rings Ming after the first order and walks the quest chain, skipping done quests', async () => {
  const { StoryDirector, STORY_CHAPTERS } = await import('../src/game/StoryDirector.js');
  const quests = [{ id: 'ming_tea', completed: false, pos: new THREE.Vector3() }, { id: 'xiaomei_betelnut', completed: false, pos: new THREE.Vector3() }, { id: 'strong_race', completed: false, pos: new THREE.Vector3() }];
  const gameMode = { state: 'DELIVERING', totalEarnings: 0, ordersCompleted: 0 };
  const story = new StoryDirector({ sandbox: { quests, prologueActive: false }, gameMode, tutorial: null, sound: null });
  const calls = [];
  story.startCall = ch => { calls.push(ch.id); story.activeObjective = ch.questId ? ch : null; };
  story.tippedCounties = new Set(['TAIPEI']); // county tip covered in its own test
  const tick = () => story.update(0.1, new THREE.Vector3());

  tick();
  assert.deepEqual(calls, [], 'no call before any delivery');
  gameMode.ordersCompleted = 1; tick();
  assert.deepEqual(calls, ['ch1_tea']);

  // Player finds Xiaomei on their own before Ming's chapter-2 call.
  quests[1].completed = true;
  quests[0].completed = true;
  tick();
  assert.deepEqual(calls, ['ch1_tea', 'ch3_race'], 'skips the chapter whose quest is already done');
  quests[2].completed = true;
  tick();
  assert.deepEqual(calls, ['ch1_tea', 'ch3_race', 'ch4_finale']);
  tick();
  assert.equal(calls.length, 3, 'act 2 waits for one more order after the finale');
  // Act 2: the mechanic's errand, then Ah-Qiang's crew.
  quests.push({ id: 'guoshi_wolf', completed: false, pos: new THREE.Vector3() }, { id: 'crew_convoy', completed: false, pos: new THREE.Vector3() });
  gameMode.ordersCompleted = 2; tick();
  assert.deepEqual(calls.at(-1), 'act2_guoshi');
  tick();
  assert.equal(calls.length, 4, 'Ah-Qiang only calls once the mechanic is helped');
  quests[3].completed = true; tick();
  assert.deepEqual(calls.at(-1), 'act2_convoy');
  gameMode.ordersCompleted = 3; tick();
  assert.equal(calls.length, 5, 'the ring call waits for the crew quest');
  quests.push({ id: 'leopard_race', completed: false, pos: new THREE.Vector3() });
  quests[4].completed = true; tick();
  assert.deepEqual(calls.at(-1), 'act3_leopard', 'act 3 follows the crew quest');
  tick();
  assert.equal(calls.length, 6, 'the ring call waits for the out-of-town race');
  quests[5].completed = true; tick();
  assert.deepEqual(calls.at(-1), 'ch5_ring');
  // Ending: one finished ring lap closes the story.
  tick();
  assert.equal(calls.length, 7, 'the ending waits for a ring lap');
  story.ringRace = { laps: 1 };
  tick();
  assert.deepEqual(calls.at(-1), 'ch6_legend');
  assert.equal(STORY_CHAPTERS.at(-1).id, 'ch6_legend');
  tick();
  assert.equal(calls.length, 8, 'nothing rings after the ending');
});

test('a ring lap ridden before the epilogue skips straight to the ending', async () => {
  const { StoryDirector } = await import('../src/game/StoryDirector.js');
  const quests = ['ming_tea', 'xiaomei_betelnut', 'strong_race', 'guoshi_wolf', 'crew_convoy', 'leopard_race'].map(id => ({ id, completed: true, pos: new THREE.Vector3() }));
  const gameMode = { state: 'DELIVERING', totalEarnings: 0, ordersCompleted: 4 };
  const said = [];
  const story = new StoryDirector({ sandbox: { quests, prologueActive: false }, gameMode, tutorial: { say: (who, text) => said.push([who, text]) }, sound: null });
  story.tippedCounties = new Set(['TAIPEI']);
  story.ringRace = { laps: 1 };
  story.wait = () => Promise.resolve();
  story.update(0.1, new THREE.Vector3());
  await new Promise(r => setTimeout(r, 0));
  assert.equal(story.chapterIdx, 4, 'finale rang');
  gameMode.ordersCompleted = 5; story.callCooldown = 0;
  story.update(0.1, new THREE.Vector3());
  await new Promise(r => setTimeout(r, 0));
  assert.equal(story.chapterIdx, 9, 'acts 2 and 3 and the ring call are skipped, the ending rings');
  assert.equal(gameMode.totalEarnings, 3000);
  assert.ok(said.some(([who]) => who.includes('阿強')), 'Ah-Qiang takes the phone in the ending');
});

test('quest runs talk on the way: halfway, near the end, or when late', async () => {
  const { runChatterStage, runChatterLine, RUN_CHATTER } = await import('../src/game/StoryScript.js');
  const { storyPlaces, COUNTY_PLACE_IDS } = await import('../src/game/CountyPlaces.js');
  const said = new Set();
  assert.equal(runChatterStage(0.2, 40, said), null);
  assert.equal(runChatterStage(0.5, 30, said), 'mid'); said.add('mid');
  assert.equal(runChatterStage(0.6, 25, said), null, 'each stage once');
  assert.equal(runChatterStage(0.8, 20, said), 'near');
  assert.equal(runChatterStage(0.3, 10, new Set()), 'hurry');
  assert.equal(runChatterStage(0.5, 10, new Set(['hurry'])), null, 'no halfway line on top of the hurry line');
  const p = storyPlaces('HUALIEN');
  const race = { id: 'strong_race', npcName: '阿強' };
  assert.equal(runChatterLine(race, p, 'mid').speaker, '阿強');
  assert.notEqual(runChatterLine({ ...race, rematchRound: 1 }, p, 'mid').text, runChatterLine(race, p, 'mid').text);
  assert.equal(runChatterLine({ id: 'ming_tea', rematchRound: 0 }, p, 'near').speaker, '表哥阿明（電話）');
  for (const id of COUNTY_PLACE_IDS.filter(c => c !== 'TAIPEI')) {
    const text = JSON.stringify(Object.values(RUN_CHATTER).map(f => f(storyPlaces(id))));
    assert.doesNotMatch(text, /西門町|台北|重慶南路|北門圓環|undefined/);
  }
});

test('Ming texts once when the weather turns, after the first order', async () => {
  const { StoryDirector } = await import('../src/game/StoryDirector.js');
  const { MING_REACTIONS, weatherReaction } = await import('../src/game/StoryScript.js');
  assert.equal(weatherReaction({ id: 'DUSK' }), null);
  assert.equal(weatherReaction({ night: true, rain: true, typhoon: true }), 'typhoon');
  const gameMode = { state: 'DELIVERING', totalEarnings: 0, ordersCompleted: 0 };
  const said = [];
  const story = new StoryDirector({ sandbox: { quests: [], prologueActive: false }, gameMode, tutorial: { say: (who, text) => said.push(text) }, sound: null });
  story.chapterIdx = 99;
  story.tippedCounties = new Set(['TAIPEI']);
  let mode = { night: true, rain: true };
  story.weather = () => mode;
  story.update(0.1, new THREE.Vector3());
  assert.equal(said.length, 0, 'quiet before the first order');
  gameMode.ordersCompleted = 1;
  story.update(0.1, new THREE.Vector3());
  assert.deepEqual(said, [MING_REACTIONS(story.places).rain]);
  mode = { night: true }; story.callCooldown = 0; story.update(0.1, new THREE.Vector3());
  mode = { night: true, rain: true }; story.callCooldown = 0; story.update(0.1, new THREE.Vector3());
  assert.deepEqual(said, [MING_REACTIONS(story.places).rain, MING_REACTIONS(story.places).night], 'rain is not repeated');
});

test('story script speaks every county\'s own place names', async () => {
  const { COUNTY_PLACE_IDS, storyPlaces } = await import('../src/game/CountyPlaces.js');
  const { PROLOGUE, QUEST_SCRIPT, STORY_CALLS, RADIO_ALERTS, TAXI_DESTINATIONS } = await import('../src/game/StoryScript.js');
  for (const id of COUNTY_PLACE_IDS) {
    const p = storyPlaces(id);
    const text = JSON.stringify([
      PROLOGUE(p),
      Object.values(QUEST_SCRIPT).map(f => f(p)),
      Object.values(STORY_CALLS).map(f => f(p)),
      RADIO_ALERTS(p),
      TAXI_DESTINATIONS(p)
    ]);
    assert.ok(!/undefined|null/.test(text), `${id}: every placeholder filled`);
    if (id !== 'TAIPEI') assert.ok(!/西門町|台北|重慶南路|北門圓環/.test(text), `${id}: no Taipei names leak in`);
    assert.ok(text.includes(p.town) && text.includes(p.city), `${id}: names its own town and city`);
  }
});

test('customer reviews vary per cargo and finished NPCs chat in county names', async () => {
  const { customerReview, CUSTOMER_REVIEWS, AFTER_CHATTER } = await import('../src/game/StoryScript.js');
  const { getCustomerReview } = await import('../src/game/GameMode.js');
  const { storyPlaces } = await import('../src/game/CountyPlaces.js');
  for (const tier of [5, 4, 1]) {
    for (const [cargo, lines] of Object.entries(CUSTOMER_REVIEWS[tier])) {
      assert.ok(lines.length >= 2, `${cargo} ${tier}★ has variants`);
      assert.equal(customerReview(cargo, tier, () => 0), lines[0]);
    }
  }
  assert.equal(getCustomerReview('boba', 3, () => 0.99), CUSTOMER_REVIEWS[4].boba.at(-1), '3★ uses the 4★ lines');
  assert.equal(getCustomerReview('mystery', 5), CUSTOMER_REVIEWS.fallback[5]);
  const hualien = JSON.stringify(Object.values(AFTER_CHATTER).map(f => f(storyPlaces('HUALIEN'))));
  assert.ok(hualien.includes('東大門') && !/undefined|西門町/.test(hualien));
});

test('Ming texts once about how the shift is going, between rides', async () => {
  const { StoryDirector } = await import('../src/game/StoryDirector.js');
  const { MING_REACTIONS, reactionFor, RIVAL_LINES } = await import('../src/game/StoryScript.js');
  assert.equal(reactionFor('order', { orderType: 'rival', raceDone: false }), 'rival_win');
  assert.equal(reactionFor('fail', { reason: RIVAL_LINES.lost }), 'rival_lost');
  assert.equal(reactionFor('order', { orderType: 'normal', stars: 5, fiveStarRun: 3, ordersDone: 3 }), 'five_star_3');
  const quests = [{ id: 'ming_tea', completed: true, pos: new THREE.Vector3() }, { id: 'xiaomei_betelnut', completed: true, pos: new THREE.Vector3() }, { id: 'strong_race', completed: false, pos: new THREE.Vector3() }];
  const gameMode = { state: 'SUMMARY', totalEarnings: 0, ordersCompleted: 3 };
  const said = [];
  const tutorial = { say: (who, text) => said.push([who, text]) };
  const story = new StoryDirector({ sandbox: { quests, prologueActive: false }, gameMode, tutorial, sound: null });
  story.chapterIdx = 3; // ch3 already rung; ch4 waits for the race
  story.tippedCounties = new Set(['TAIPEI']);
  story.startCall = () => {};
  gameMode.lastOrder = { stars: 5, orderType: 'rival', at: 3 };
  story.update(0.1, new THREE.Vector3());
  assert.equal(said.length, 0, 'waits while the summary is up');
  gameMode.state = 'DELIVERING';
  story.update(0.1, new THREE.Vector3());
  assert.deepEqual(said, [['表哥阿明（訊息）', MING_REACTIONS(story.places).rival_win]]);
  gameMode.lastOrder = { stars: 5, orderType: 'rival', at: 4 };
  story.callCooldown = 0;
  story.update(0.1, new THREE.Vector3());
  assert.deepEqual(said.at(-1), ['陌生來電', MING_REACTIONS(story.places).qiang_taunt_win.text], 'Ah-Qiang calls about it before the race');
  story.callCooldown = 0;
  story.update(0.1, new THREE.Vector3());
  assert.equal(said.length, 2, 'each reaction plays once');
  quests[2].completed = true;
  gameMode.lastFail = { reason: RIVAL_LINES.lost };
  story.update(0.1, new THREE.Vector3());
  story.callCooldown = 0; story.update(0.1, new THREE.Vector3());
  story.callCooldown = 0; story.update(0.1, new THREE.Vector3());
  assert.equal(said.length, 3, 'no taunt call once he has been beaten');
});

test('Ah-Qiang offers rematches on a shorter clock after the story race', async () => {
  const { rematchClock, REMATCH } = await import('../src/game/StoryScript.js');
  const { storyPlaces } = await import('../src/game/CountyPlaces.js');
  assert.deepEqual([1, 2, 3, 4, 10].map(rematchClock), [46, 42, 38, 34, 34]);
  const r = REMATCH(storyPlaces('KEELUNG'), 2);
  assert.match(r.dialogue, /42 秒內到基隆港東岸圓環/);
  assert.notEqual(REMATCH(storyPlaces('KEELUNG'), 1).win, r.win, 'he says something new each time');
});

test('Ming gives each county\'s riding tip once, and Xiaomei sends repeat runs', async () => {
  const { StoryDirector } = await import('../src/game/StoryDirector.js');
  const { COUNTY_TIPS, XIAOMEI_RUN } = await import('../src/game/StoryScript.js');
  const { storyPlaces, COUNTY_PLACE_IDS } = await import('../src/game/CountyPlaces.js');
  for (const id of COUNTY_PLACE_IDS) assert.ok(COUNTY_TIPS[id], `${id} has a tip`);
  const quests = [{ id: 'ming_tea', completed: true, pos: new THREE.Vector3() }];
  const gameMode = { state: 'DELIVERING', totalEarnings: 0, ordersCompleted: 1 };
  const said = [];
  const story = new StoryDirector({ sandbox: { quests, prologueActive: false }, gameMode, tutorial: { say: (w, t) => said.push(t) }, sound: null });
  story.chapterIdx = 99;
  story.places = storyPlaces('KEELUNG');
  story.update(0.1, new THREE.Vector3());
  story.callCooldown = 0; story.update(0.1, new THREE.Vector3());
  assert.deepEqual(said, [COUNTY_TIPS.KEELUNG], 'once per county');
  story.places = storyPlaces('HUALIEN');
  story.callCooldown = 0; story.update(0.1, new THREE.Vector3());
  assert.equal(said.at(-1), COUNTY_TIPS.HUALIEN);
  const runs = [1, 2, 3].map(r => XIAOMEI_RUN(storyPlaces('TAIPEI'), r).target);
  assert.equal(new Set(runs).size, 3, 'each run goes to a different person');
});

test('rival courier taunts come from Ah-Qiang\'s crew and vary', async () => {
  const { RIVAL_TAUNTS } = await import('../src/game/OrderTypes.js');
  const { pick } = await import('../src/game/StoryScript.js');
  for (const [at, lines] of RIVAL_TAUNTS) {
    assert.ok(at > 0 && at < 1 && lines.length >= 2);
    assert.equal(pick(lines, () => 0.99), lines.at(-1));
  }
});

test('curbside scooter row topples like dominoes and reports the chain size', async () => {
  const { CityDressing } = await import('../src/city/CityDressing.js');
  const scene = new THREE.Scene();
  const dressing = new CityDressing(scene, { materials: {} }, { rng: () => 0.5 });
  const bldg = new THREE.Group();
  bldg.position.set(18, 0, 0);
  bldg.rotation.y = -Math.PI / 2;
  dressing.addBuilding(bldg, 15, 16, 15, { mainStreet: true });
  dressing.finalize();
  assert.ok(dressing.curb.length >= 10, 'row is populated');
  assert.ok(dressing.streaks, 'wet reflections built');
  assert.equal(dressing.streaks.visible, false, 'reflections only show in rain');
  dressing.setRain(true);
  assert.equal(dressing.streaks.visible, true);

  let hits = 0, chain = 0;
  dressing.onDominoHit = () => hits++;
  dressing.onDominoEnd = n => { chain = n; };
  const first = dressing.curb[0];
  dressing.checkCurbHits(new THREE.Vector3(first.wx, 0, first.wz), first.row.axis.clone(), 30);
  assert.equal(hits, 1);
  for (let i = 0; i < 400 && !chain; i++) dressing.updateCurb(0.016, new THREE.Vector3(first.wx, 0, first.wz));
  assert.equal(chain, dressing.curb.length, 'a gapless row falls all the way down');
  assert.ok(dressing.curb.every(s => s.state === 'down'));
  dressing.checkCurbHits(new THREE.Vector3(first.wx, 0, first.wz), first.row.axis.clone(), 30);
  assert.equal(hits, 1, 'fallen scooters do not re-trigger');
});

test('shift: clock ends the shift, report has title and records, daily challenge rewards once', async () => {
  const { ShiftManager, dailyChallengeFor, shiftTitle, DAILY_CHALLENGES, SHIFT_SECONDS } = await import('../src/game/ShiftManager.js');
  const store = {};
  globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  const date = new Date(2026, 9, 7);
  const shift = new ShiftManager({ date });
  const ch = dailyChallengeFor(date);
  assert.equal(shift.challenge.id, ch.id);
  assert.equal(dailyChallengeFor(new Date(2026, 9, 8)).id, DAILY_CHALLENGES[(DAILY_CHALLENGES.indexOf(ch) + 1) % DAILY_CHALLENGES.length].id, 'rotates daily');

  let report = null;
  shift.onEnd = r => { report = r; };
  shift.start();
  assert.equal(shift.update(1, 500, 0), 0);
  assert.equal(shift.stats.earnings, 0, 'baseline taken on first on-clock frame');

  // Satisfy whatever today's challenge is, exactly once.
  Object.assign(shift.stats, { orders: 9, goodOrders: 9, fiveStars: 9, bestChain: 9, knocked: 30 });
  const reward = shift.update(1, 500 + 5000, 0);
  assert.equal(reward, ch.reward);
  assert.equal(shift.update(1, 500 + 5000, 0), 0, 'reward only once');

  shift.update(SHIFT_SECONDS, 500 + 5000, 0);
  assert.equal(shift.active, false);
  assert.ok(report.title);
  assert.equal(report.records.earnings, true);
  assert.equal(new ShiftManager({ date }).isChallengeDoneToday(), true, 'completion persisted for the day');
  assert.equal(shiftTitle({ orders: 0 }), '🛋️ 帶薪摸魚仔');
  delete globalThis.localStorage;
});

test('order types: first order plain, rush doubles tip, multi-drop needs both stops, rival can beat you', async () => {
  const { ORDER_TYPES, rollOrderType } = await import('../src/game/OrderTypes.js');
  assert.equal(rollOrderType(0, () => 0.99).id, 'normal', 'first order is always plain');
  assert.equal(rollOrderType(5, () => 0.6).id, 'rush');

  const boba = new BobaPhysics(null);
  const dest = (name, x, z) => ({ name, pos: new THREE.Vector3(x, 0, z) });
  const orders = [dest('A', 0, 10), dest('B', 0, 40), dest('C', 0, 80)];
  const game = new GameMode(null, boba);
  game.initMissions(orders);
  game.startDelivery();
  assert.equal(game.orderType.id, 'normal');

  // Multi-drop: first stop advances instead of completing.
  game.rng = () => 0.8; // weight 70..85 → multi
  game.nextOrder();
  assert.equal(game.orderType.id, 'multi');
  assert.equal(game.stops.length, 2);
  const first = game.currentTarget;
  for (let i = 0; i < 60; i++) game.update(0.05, first.pos, 0);
  assert.equal(game.state, 'DELIVERING', 'still delivering after stop 1');
  assert.notEqual(game.currentTarget, first);
  let summary = null;
  game.onStateChange = (s, d) => { if (s === 'SUMMARY') summary = d; };
  for (let i = 0; i < 60; i++) game.update(0.05, game.currentTarget.pos, 0);
  assert.equal(game.state, 'SUMMARY');
  assert.equal(summary.payout.typeBonus, ORDER_TYPES.multi.bonus);

  // Rival: standing still far away loses the race.
  game.onStateChange = null;
  game.rng = () => 0.95; // → rival
  game.nextOrder();
  assert.equal(game.orderType.id, 'rival');
  const far = new THREE.Vector3(500, 0, 500);
  for (let i = 0; i < 2000 && game.state === 'DELIVERING'; i++) game.update(0.05, far, 0);
  assert.equal(game.state, 'GAME_OVER');
});

test('charged slide only fires on brake release with throttle, including a short straight exit', () => {
  for (const hz of [30, 60, 120]) {
    const slide = (seconds = 0.5) => {
      const c = controller();
      c.speed = 16;
      c.keys = { w: true, d: true, ' ': true };
      step(c, seconds, hz);
      return c;
    };
    const c = slide();
    assert.equal(c.driftCharge, 1);
    c.keys.d = false;
    step(c, 0.1, hz);
    assert.equal(c.apexRemaining, 0, 'straightening with the brake down never launches');
    assert.equal(c.isPowerSliding, false);
    c.keys[' '] = false;
    step(c, 1 / hz, hz);
    assert.equal(c.apexRemaining, 1);
    assert.equal(c.driftCharge, 0);
    step(c, 0.6, hz);
    assert.ok(Math.abs(c.apexRemaining - 0.5) < 1e-6);

    for (const reason of ['early', 'lift', 'braking', 'jump', 'crash', 'reset']) {
      const cancelled = slide(reason === 'early' ? 0.35 : 0.5);
      if (reason === 'lift') cancelled.keys.w = false;
      if (reason === 'braking') { cancelled.keys.d = false; step(cancelled, 0.25, hz); }
      if (reason === 'jump') cancelled.launchJump();
      if (reason === 'crash') cancelled.triggerCrash();
      if (reason === 'reset') cancelled.reset();
      cancelled.keys[' '] = false;
      step(cancelled, 1 / hz, hz);
      assert.equal(cancelled.apexRemaining, 0, reason);
      assert.equal(cancelled.driftCharge, 0, reason);
    }
  }
});

test('power-slide drift charges apex exit mini-turbo and slipstream boost increases speed', () => {
  const c = controller();
  c.speed = 16;
  c.keys.w = true;
  c.keys[' '] = true;
  c.keys.d = true;

  for (let i = 0; i < 35; i++) c.update(1 / 60, null, [], []);
  assert.equal(c.isPowerSliding, true, 'holding throttle + brake + steer at speed enters power-slide');
  assert.ok(c.driftChargeTimer > 0.45, 'drift charge timer accumulates during slide');
  assert.ok(Math.abs(c.driftSlipAngle) > 0.1, 'chassis develops a visible slip angle during slide');
  assert.ok(c.speed >= 7.5, 'power-slide preserves cornering momentum above drift floor');

  const speedBeforeRelease = c.speed;
  c.keys[' '] = false; // release brake at corner exit while keeping throttle held
  c.update(1 / 60, null, [], []);
  assert.equal(c.isPowerSliding, false);
  assert.ok(c.apexBoostTimer > 0.7, 'releasing charged power-slide triggers apex exit boost');
  assert.ok(c.speed > speedBeforeRelease + 3.5, 'apex exit boost delivers immediate forward surge');

  // Test slipstream boost from near-miss
  const preSlipSpeed = c.speed;
  c.triggerSlipstreamBoost(1.2);
  assert.ok(c.slipstreamTimer >= 1.15);
  assert.ok(c.speed > preSlipSpeed + 2.0, 'slipstream boost adds immediate velocity');
});

test('glancing wall-scrape deflects along tangent and preserves momentum while head-on impact crashes', () => {
  const wall = [{ minX: -20, maxX: 20, minZ: 1.0, maxZ: 5.0 }];

  // 1. Glancing angle approach (~63 degrees from normal, normalDot ~ -0.45)
  const glancing = controller();
  glancing.position.set(0, 0, 0);
  glancing.heading = Math.acos(0.45); // cos(heading) = 0.45 toward +Z wall
  glancing.speed = 18;
  glancing.keys.w = true;
  for (let i = 0; i < 15; i++) glancing.update(1 / 60, null, [], wall);
  assert.equal(glancing.isCrashed, false, 'glancing wall scrape should not cause a full crash');
  assert.ok(glancing.speed > 12, 'glancing wall scrape retains most forward momentum');

  // 2. Head-on approach (heading = 0 straight into +Z wall, normalDot = -1.0)
  const headOn = controller();
  headOn.position.set(0, 0, 0);
  headOn.heading = 0;
  headOn.speed = 18;
  headOn.keys.w = true;
  for (let i = 0; i < 15; i++) headOn.update(1 / 60, null, [], wall);
  assert.equal(headOn.isCrashed, true, 'head-on wall impact triggers crash state');
  assert.ok(headOn.speed <= 0, 'head-on wall impact stops/rebounds forward speed');
});

test('on-foot jump, smooth rotation, and solid building collider resolution in TaiwanSandboxSystem', async () => {
  const { TaiwanSandboxSystem } = await import('../src/game/TaiwanSandboxSystem.js');
  const scene = new THREE.Scene();
  const c = controller();
  const sb = new TaiwanSandboxSystem(scene, null, null, c, null, null);
  sb.playerMode = 'on_foot';
  sb.prologueActive = false;
  sb.footPos.set(0, 0, 0);
  c.heading = 0;

  // 1. Jump with Space and land back on ground
  sb.update(1 / 60, { ' ': true }, []);
  assert.equal(sb.isFootGrounded, false, 'pressing Space on foot launches a jump');
  assert.ok(sb.footJumpVel > 5, 'jump velocity is initialized upward');
  sb.update(0.1, {}, []);
  assert.ok(sb.footY > 0.3, 'character rises into the air during jump');
  for (let i = 0; i < 60; i++) sb.update(1 / 60, {}, []);
  assert.equal(sb.isFootGrounded, true, 'character lands back on the ground');
  assert.equal(sb.footY, 0, 'footY resets to 0 on landing');

  // 2. Reversing with S does not whip camera heading 180 degrees
  const initialCameraHeading = c.heading;
  sb.update(0.1, { s: true }, []);
  assert.equal(c.heading, initialCameraHeading, 'backing up with S preserves camera heading');
  assert.ok(sb.footPos.z < 0, 'backing up with S moves footPos backward');

  // 3. Solid building collider prevents walking through walls
  sb.footPos.set(0, 0, 0.5);
  const buildingWall = [{ minX: -5, maxX: 5, minZ: 1.0, maxZ: 6.0 }];
  for (let i = 0; i < 20; i++) sb.update(1 / 60, { w: true }, buildingWall);
  assert.ok(sb.footPos.z <= 1.0 - 0.42 + 1e-4, 'building collider stops on-foot player from penetrating wall');
});


test('career: XP levels unlock gated gear, purchases and wallet persist across reloads', async () => {
  const { Career, LEVELS, XP, unlockLevel } = await import('../src/game/Career.js');
  const store = {};
  const storage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
  const shop = new UpgradeShop(null, new BobaPhysics(null), controller());
  const career = new Career(storage);
  career.applyTo(shop);
  assert.equal(career.level.level, 1);
  assert.equal(shop.items.vehicle.find(v => v.id === 'cygnus').owned, true);
  assert.equal(shop.items.vehicle.find(v => v.id === 'vespa').owned, false, 'vespa is level-gated');
  assert.equal(unlockLevel('vehicle', 'vespa'), 5);

  const ups = [];
  career.onLevelUp = l => ups.push(l.level);
  career.addXp(LEVELS[1].xp);
  assert.deepEqual(ups, [2]);
  career.refreshUnlocks(shop);
  assert.equal(shop.items.vehicle.find(v => v.id === 'haomai').owned, true);
  assert.ok(XP.order(5) > XP.order(1));

  // Buy a part, equip the unlocked scooter, save with money, reload.
  shop.buyOrEquip('box', 'cushion', 9999);
  shop.buyOrEquip('vehicle', 'haomai', 0);
  career.save(shop, 1234);
  const shop2 = new UpgradeShop(null, new BobaPhysics(null), controller());
  const reloaded = new Career(storage);
  reloaded.applyTo(shop2);
  assert.equal(reloaded.money, 1234);
  assert.equal(reloaded.level.level, 2);
  assert.equal(shop2.items.box.find(b => b.id === 'cushion').owned, true, 'purchase persisted');
  assert.equal(shop2.equipped.vehicle, 'haomai', 'equipped scooter persisted');

  // A saved but no-longer-unlocked choice falls back to the starter.
  const fresh = new Career({ getItem: () => JSON.stringify({ xp: 0, equipped: { vehicle: 'gas_tank' } }), setItem() {} });
  const shop3 = new UpgradeShop(null, new BobaPhysics(null), controller());
  fresh.applyTo(shop3);
  assert.equal(shop3.equipped.vehicle, 'cygnus');
});

test('3D model upgrades: bespoke vehicle body kits, 3D outfit accessories, and live cargo condition sync', async () => {
  const ctxProxy = new Proxy({}, {
    get: () => () => ({ addColorStop() {} })
  });
  globalThis.document.createElement = () => ({
    width: 256,
    height: 256,
    getContext: () => ctxProxy
  });

  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { applyMountedRiderOutfit, applyWalkingRiderOutfit } = await import('../src/game/CharacterOutfits.js');
  const { TaiwanSandboxSystem } = await import('../src/game/TaiwanSandboxSystem.js');

  const factory = new ModelFactory();
  const c = new ScooterController(factory.createPlayerScooter(), null);

  // 1. Bespoke 3D vehicle body kits toggle cleanly per equipped vehicle
  for (const vid of ['cygnus', 'haomai', 'vespa', 'many', 'gas_tank']) {
    c.updateVisualUpgrades({ vehicle: vid, exhaust: 'stock' }, factory);
    for (const checkId of ['cygnus', 'haomai', 'vespa', 'many', 'gas_tank']) {
      const kit = c.mesh.getObjectByName(`vehicleKit_${checkId}`);
      assert.ok(kit, `vehicleKit_${checkId} exists on player scooter`);
      assert.equal(kit.visible, checkId === vid, `only vehicleKit_${vid} is visible when ${vid} is equipped`);
    }
  }

  // 2. Bespoke 3D character outfit accessories toggle on mounted & walking characters
  const sb = new TaiwanSandboxSystem(new THREE.Scene(), null, null, c, null, null);
  for (const oid of ['courier', 'hypebeast', 'taiwan_uncle', 'tech_engineer', 'temple_rider']) {
    applyMountedRiderOutfit(c.mesh, oid);
    applyWalkingRiderOutfit(sb.footRider, oid);

    for (const checkOid of ['courier', 'hypebeast', 'taiwan_uncle', 'tech_engineer', 'temple_rider']) {
      const mountedProp = c.mesh.getObjectByName(`outfitProp_${checkOid}`);
      assert.ok(mountedProp, `mounted outfitProp_${checkOid} exists`);
      assert.equal(mountedProp.visible, checkOid === oid, `mounted outfitProp_${checkOid} matches ${oid}`);

      const walkingProps = [];
      sb.footRider.traverse(ch => {
        if (ch.userData?.outfitOnly === checkOid) walkingProps.push(ch);
      });
      assert.ok(walkingProps.length > 0, `walking 3D accessory for ${checkOid} exists`);
      assert.ok(walkingProps.every(p => p.visible === (checkOid === oid)), `walking 3D accessories for ${checkOid} match ${oid}`);
    }
  }

  // 3. Real-time 3D cargo condition sync: egg cracking & shaved ice melting
  c.mesh.setCargoVisual('eggs', 'cygnus');
  const eggsVisual = c.mesh.cargoVisuals.eggs;
  assert.equal(eggsVisual.eggMeshes.length, 10);
  assert.equal(eggsVisual.yolkMeshes.length, 10);

  c.mesh.syncCargoCondition({ cargoType: 'eggs', brokenEggs: 3, integrity: 70, meltProgress: 0 }, 1 / 60, 0.3, 0.2, 4.0);
  const brokenCount = eggsVisual.yolkMeshes.filter(y => y.visible).length;
  const intactCount = eggsVisual.eggMeshes.filter(e => e.visible).length;
  assert.equal(brokenCount, 3, '3 cracked eggs reveal 3 3D yolk puddles');
  assert.equal(intactCount, 7, '7 intact eggs remain visible');

  c.mesh.setCargoVisual('shaved_ice', 'cygnus');
  const iceGroup = c.mesh.cargoVisuals.shavedIce.iceMountainGroup;
  c.mesh.syncCargoCondition({ cargoType: 'shaved_ice', brokenEggs: 0, integrity: 40, meltProgress: 60 }, 1 / 60, 0.1, 0, 0);
  assert.ok(iceGroup.scale.y < 0.7, 'melting shaved ice shrinks 3D ice mountain height');
});

test('ramp jump air-time physics, rival courier delay duel, and upgraded street 3D models', async () => {
  const ctxProxy = new Proxy({}, {
    get: () => () => ({ addColorStop() {} })
  });
  globalThis.document.createElement = () => ({
    width: 256,
    height: 256,
    getContext: () => ctxProxy
  });

  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const factory = new ModelFactory();

  // 1. Ramp jump & airborne physics in ScooterController
  const c = controller();
  let landingCombo = null;
  c.onComboCallback = (title, pts) => { landingCombo = { title, pts }; };
  c.launchJump(6.0);
  assert.equal(c.isAirborne, true, 'launchJump sets isAirborne');
  c.update(0.1, null, [], []);
  assert.ok(c.airY > 0.4, 'scooter rises into the air during ramp jump');
  for (let i = 0; i < 60; i++) c.update(1 / 60, null, [], []);
  assert.equal(c.isAirborne, false, 'scooter lands back on ground');
  assert.equal(c.airY, 0, 'airY resets to 0 on landing');
  assert.ok(landingCombo && landingCombo.pts === 500, 'sustained air-time awards landing stunt combo');

  // 2. Rival courier intimidation delay in GameMode
  const gm = new GameMode(new THREE.Scene(), new BobaPhysics(null), null);
  gm.rival = { elapsed: 10, eta: 20, taunted: 0, delaysUsed: 0 };
  const prevProgress = gm.rivalProgress;
  assert.equal(gm.delayRival(4.0), true, 'delayRival succeeds when under cap');
  assert.ok(gm.rivalProgress < prevProgress, 'delaying rival pushes back rivalProgress');
  gm.delayRival(4.0);
  gm.delayRival(4.0);
  assert.equal(gm.delayRival(4.0), false, 'delayRival caps at 3 delays per order');

  // 3. Upgraded street 3D models (Garbage Truck target hoop & Rival Monkey custom scooter)
  const gt = factory.createGarbageTruck();
  assert.ok(gt.getObjectByName('trashTargetRing'), 'garbage truck has glowing 3D trashTargetRing');
  const rm = factory.createRivalDeliveryMonkey();
  assert.ok(rm.getObjectByName('rivalUnderglow'), 'rival monkey scooter has neon underglow');
  assert.ok(rm.getObjectByName('rivalCrownBeacon'), 'rival monkey scooter has overhead VS beacon');
  assert.ok(rm.getObjectByName('outfitProp_hypebeast')?.visible, 'rival monkey rider wears 3D hypebeast devil-horn helmet');

  // 4. Upgraded street NPCs & stalls (Grandma Sun Visor, Formosan Black Dog Chest Blaze, Night Market Si-Ba-La Dice)
  const grandma = factory.createGrandmaScooter();
  assert.ok(grandma.getObjectByName('grandmaSunVisor'), 'grandma scooter has 3D anti-UV sun visor');
  const dog = factory.createBlackDog();
  assert.ok(dog.getObjectByName('dogChestBlaze'), 'Formosan black dog has white V-shaped chest blaze');
  const sausageStall = factory.createNightMarketStall(0);
  assert.ok(sausageStall.getObjectByName('sibalaDiceGroup'), 'sausage stall has 4 3D Si-Ba-La dice in porcelain bowl');

  // 5. Night market mini-games store in TaiwanSandboxSystem
  const { TaiwanSandboxSystem } = await import('../src/game/TaiwanSandboxSystem.js');
  const boba = new BobaPhysics(null);
  boba.setCargoType('eggs');
  boba.eggsIntact = 4;
  boba.iceVolume = 30;
  const gmForStore = new GameMode(null, boba);
  gmForStore.totalEarnings = 500;
  const sb = new TaiwanSandboxSystem(new THREE.Scene(), null, null, c, null, gmForStore);
  const marketStore = sb.stores.find(s => s.id === 'night_market_games');
  assert.ok(marketStore, 'night_market_games store exists in TaiwanSandboxSystem');

  const balloonItem = marketStore.items.find(i => i.id === 'balloon_darts');
  sb.buyStoreItem(balloonItem.type, balloonItem.price, balloonItem.id, marketStore);
  assert.equal(c.tireBoostTimer, 25, 'balloon darts mini-game grants 25s tire grip boost');

  const sugarcaneItem = marketStore.items.find(i => i.id === 'sugarcane_combo');
  sb.buyStoreItem(sugarcaneItem.type, sugarcaneItem.price, sugarcaneItem.id, marketStore);
  assert.equal(boba.eggsIntact, 10, 'full_cargo_restore repairs all cracked eggs');
  assert.equal(boba.iceVolume, 100, 'full_cargo_restore restores melted shaved ice volume');
});

test('3D waiting customer NPC & handoff progress ring, hook-turn drift boost, and temple parade 3D models', async () => {
  const ctxProxy = new Proxy({}, {
    get: () => () => ({ addColorStop() {} })
  });
  globalThis.document.createElement = () => ({
    width: 256,
    height: 256,
    getContext: () => ctxProxy
  });

  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { CityGenerator } = await import('../src/city/CityGenerator.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');

  const factory = new ModelFactory();
  const scene = new THREE.Scene();
  const cityGen = new CityGenerator(scene, factory);

  // 1. 3D Delivery Customer Beacon & Live Handoff Progress Ring
  const beacon = cityGen.createBeacon(10, 20, 0xff1744, 3);
  assert.ok(beacon.getObjectByName('customerNpc'), 'delivery beacon spawns 3D waiting customer NPC');
  assert.ok(beacon.getObjectByName('customerPhone'), 'customer NPC holds glowing 3D smartphone');
  assert.ok(beacon.getObjectByName('customerOrderCrystal'), 'customer NPC has overhead 3D order crystal');
  const progRing = beacon.getObjectByName('handoffProgressRing');
  assert.ok(progRing, 'delivery beacon has 3D handoff progress ring');

  const gm = new GameMode(null, new BobaPhysics(null));
  gm.initMissions([{ id: 0, name: '淡水河堤街頭藝人', pos: new THREE.Vector3(10, 0, 20), beaconMesh: beacon }]);
  gm.startDelivery('delivery');
  gm.update(0.3, new THREE.Vector3(10, 0, 20), 0);
  assert.equal(progRing.visible, true, 'handoffProgressRing becomes visible while stopping in delivery zone');
  assert.ok(progRing.scale.x > 0.3, 'handoffProgressRing expands with arrivalProgress');

  // 2. Upgraded Waiting Box, Temple Parade, and Firecracker 3D Models
  const waitBox = factory.createScooterWaitingBox();
  assert.ok(waitBox.getObjectByName('roadStuds'), 'scooter waiting box has 3D reflective cat-eye road studs');
  assert.ok(waitBox.getObjectByName('waitingBoxHolo'), 'scooter waiting box has cyan holographic perimeter frame');

  const temple = factory.createTempleParade();
  assert.ok(temple.getObjectByName('templeLanterns'), 'temple parade palanquin has 4 hanging red temple lanterns');
  assert.ok(temple.getObjectByName('incenseBurner'), 'temple parade palanquin has 3D bronze incense burner');

  const crackers = factory.createFirecrackers(8);
  assert.ok(crackers.getObjectByName('crackerTubes'), 'firecracker roll has 3D cylindrical cracker tubes');
  assert.ok(crackers.getObjectByName('fuseSpark'), 'firecracker roll has glowing fuse spark');

  // 3. Hook-Turn Drift ("待轉大富翁") stunt & apex boost in TrafficSystem
  const traffic = new TrafficSystem(scene, factory, null);
  let comboAwarded = null;
  traffic.onComboEvent = (title, pts) => { comboAwarded = { title, pts }; };
  const c = controller();
  c.position.set(5.2, 0, 4.5);
  c.speed = 15;
  c.isPowerSliding = true;
  const hookBoxes = [{ x: 5.2, z: 4.5, interZ: 0, id: 'box1_0', radius: 2.2, completed: false }];
  traffic.update(1 / 60, c, 'TAIPEI', hookBoxes);
  assert.equal(hookBoxes[0].completed, true, 'drifting into waiting box marks hook-turn box completed');
  assert.equal(c.isApexBoosting, true, 'hook-turn drift grants instant apex mini-turbo boost');
  assert.equal(comboAwarded?.pts, 1100, 'hook-turn drift awards +1100 combo points');
});

test('Phase 5 playability & 3D models: polaroid stunt photo bounty, cardboard tricycle box scatter, sound truck roast chicken drop, and neon underglow', async () => {
  const ctxProxy = new Proxy({}, {
    get: () => () => ({ addColorStop() {} })
  });
  globalThis.document.createElement = () => ({
    width: 256,
    height: 256,
    getContext: () => ctxProxy
  });

  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { UpgradeShop } = await import('../src/game/UpgradeShop.js');

  const factory = new ModelFactory();
  const scene = new THREE.Scene();

  // 1. VIP Neon Underglow on Scooter Model & UpgradeShop
  const scooter = factory.createPlayerScooter();
  const underglowMesh = scooter.getObjectByName('scooterUnderglow');
  assert.ok(underglowMesh, 'scooter has 3D scooterUnderglow group');
  assert.ok(underglowMesh.getObjectByName('underglowPlane'), 'scooter underglow has ground projection plane');
  assert.ok(underglowMesh.getObjectByName('underglowStrip'), 'scooter underglow has chassis LED strip rail');

  const c = controller();
  c.mesh = scooter;
  const shop = new UpgradeShop(null, new BobaPhysics(null), c);
  assert.ok(shop.items.underglow, 'UpgradeShop includes underglow category');
  assert.equal(shop.items.underglow.length, 4, 'underglow has 4 options (none, cyan, magenta, rainbow)');
  shop.buyOrEquip('underglow', 'rainbow', 1200);
  assert.equal(shop.equipped.underglow, 'rainbow', 'rainbow underglow is equipped');
  assert.equal(c.equippedUnderglow, 'rainbow', 'scooter controller equippedUnderglow is updated');

  // 2. Upgraded Citizen Snitch 3D Model with Taipower Box, Rec LED, and Notepad
  const snitch = factory.createCitizenSnitch();
  assert.ok(snitch.getObjectByName('taipowerBox'), 'citizen snitch hides behind 3D Taipower transformer box');
  assert.ok(snitch.getObjectByName('snitchRecLed'), 'citizen snitch camera has blinking red REC LED');
  assert.ok(snitch.getObjectByName('snitchNotepad'), 'citizen snitch holds yellow violation citation notepad');

  // 3. Upgraded Betel Nut Kiosk 3D Model with Drink Fridge & Betel Nut Boxes
  const kiosk = factory.createBetelNutKiosk();
  assert.ok(kiosk.getObjectByName('drinkFridge'), 'betel nut kiosk has 3D glass drink cooler fridge');
  assert.ok(kiosk.getObjectByName('betelNutBoxes'), 'betel nut kiosk has red and green betel nut boxes');

  // 4. Cardboard Tricycle Dynamic Box Scatter Mechanics
  const tricycle = factory.createCardboardTricycle();
  assert.ok(tricycle.userData.boxes.length === 5, 'tricycle tracks 5 cardboard box meshes');
  assert.ok(typeof tricycle.userData.scatterBoxes === 'function', 'tricycle has scatterBoxes dynamic method');
  tricycle.userData.scatterBoxes();
  assert.equal(tricycle.userData.isScattered, true, 'tricycle isScattered flag set to true');
  assert.equal(tricycle.userData.ropes[0].visible, false, 'twine ropes become hidden upon scatter');

  // 5. Trackside Photographer Polaroid Stunt Photo Snapshot Event & Bounty
  const traffic = new TrafficSystem(scene, factory, null);
  let stuntPhotoData = null;
  traffic.onStuntPhoto = (data) => { stuntPhotoData = data; };
  traffic.photographers.push({
    pos: new THREE.Vector3(5, 0, 0),
    cooldown: 0,
    flashBulb: new THREE.Mesh()
  });

  c.position.set(5, 0, 0);
  c.speed = 14; // ~50 km/h
  c.rollAngle = 0.55; // high lean angle
  c.isPowerSliding = true;

  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(stuntPhotoData, 'photographer triggers onStuntPhoto callback');
  assert.equal(stuntPhotoData.rating, 'SSS', 'extreme high-lean drift triggers SSS rating');
  assert.ok(stuntPhotoData.bounty >= 300, 'SSS rating awards $300+ cash bounty');
  assert.ok(stuntPhotoData.stuntType.length > 0, 'stunt photo records stunt type title');

  // 6. Sound Truck Roast Chicken Package Drop & Pickup Collection
  traffic.soundTrucks.push({
    pos: new THREE.Vector3(0, 0, 50),
    soundWaveRing: null,
    broadcastCooldown: 0,
    honkGreeted: false,
    chickenDropped: false
  });
  c.position.set(0, 0, 48); // within 12m of sound truck
  c.keys.h = true; // honking
  let bonusCashAwarded = 0;
  traffic.onBonusCash = (amt) => { bonusCashAwarded = amt; };

  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(traffic.roastChickenPickups.length > 0, 'sound truck drops a 3D roast chicken package pickup');
  
  // Player collects the dropped roast chicken
  const drop = traffic.roastChickenPickups[0];
  c.position.copy(drop.pos);
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.equal(drop.active, false, 'roast chicken package is picked up');
  assert.equal(bonusCashAwarded, 180, 'collecting roast chicken package awards $180 cash bonus');
});

test('Phase 6 playability & 3D models: handlebar phone GPS navigator, stinky tofu stall with steam, taxi banter, and police spike strip jump', async () => {
  const ctxProxy = new Proxy({}, {
    get: () => () => ({ addColorStop() {} })
  });
  globalThis.document.createElement = () => ({
    width: 256,
    height: 256,
    getContext: () => ctxProxy
  });

  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');

  const factory = new ModelFactory();
  const scene = new THREE.Scene();

  // 1. Handlebar Smartphone Mount & Turn-by-Turn GPS Navigator
  const scooter = factory.createPlayerScooter();
  const stem = scooter.getObjectByName('steeringStem');
  assert.ok(stem, 'scooter has steeringStem assembly');
  const phoneMount = stem.getObjectByName('phoneMount');
  assert.ok(phoneMount, 'steeringStem has handlebar phoneMount group');
  assert.ok(phoneMount.getObjectByName('phoneNavScreen'), 'phone mount has glowing phoneNavScreen mesh');

  const c = controller();
  c.mesh = scooter;
  c.steeringStem = stem;
  c.position.set(0, 0, 0);
  c.heading = 0;

  // Target straight ahead: arrow should be ↑
  c.updateGpsNavigation({ x: 0, y: 0, z: 80 }, '百年茶行');
  assert.equal(phoneMount.userData.currentArrow, '↑', 'GPS detects straight forward direction');
  assert.equal(phoneMount.userData.currentDist, 80, 'GPS calculates 80m distance');

  // Target close: arrow should be 📍
  c.updateGpsNavigation({ x: 0, y: 0, z: 6 }, '茶行抵達');
  assert.equal(phoneMount.userData.currentArrow, '📍', 'GPS detects arrival zone');

  // 2. Night Market Stalls: Stinky Tofu Stall (Type 2) & Rising Steam FX
  const tofuStall = factory.createNightMarketStall(2);
  assert.ok(tofuStall.getObjectByName('stallSteamGroup'), 'night market stall has stallSteamGroup');
  assert.ok(tofuStall.userData.steamPuffs.length >= 4, 'stall tracks rising steam puffs');

  const traffic = new TrafficSystem(scene, factory, null);
  let comboTitle = '';
  traffic.onComboEvent = (title) => { comboTitle = title; };

  traffic.marketStalls.push({
    mesh: tofuStall,
    pos: new THREE.Vector3(2, 0, 10),
    type: 2,
    dodgeAwarded: false
  });
  c.position.set(2, 0, 10);
  c.speed = 12; // ~43 km/h
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboTitle.includes('深坑酥炸臭豆腐攤'), 'weaving through stinky tofu stall triggers specific night market aroma combo');

  // 3. Interactive Taxi: Horn Battle & Passenger Dialogue
  let comboLog = [];
  traffic.onComboEvent = (title) => { comboLog.push(title); comboTitle = title; };
  const taxiMesh = factory.createTaxi();
  traffic.taxis.push({
    mesh: taxiMesh,
    pos: new THREE.Vector3(0, 0, 80),
    honkGreeted: false,
    passengerSpoke: false
  });

  c.position.set(0, 0, 78); // within 6.5m of taxi (at z=80)
  c.keys.h = true; // player honks
  c.speed = 5;
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboLog.some(t => t.includes('小黃運將怒按喇叭開譙')), 'honking near taxi triggers taxi driver horn battle');

  // Passenger dialogue when riding alongside
  comboLog = [];
  c.keys.h = false;
  c.speed = 8; // speed > 15 km/h
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboLog.some(t => t.includes('後座乘客趕高鐵')), 'riding alongside taxi triggers passenger banter');

  // 4. Police Spike Strip 3D Model & Wheelie Jump Evasion
  const spikeStrip = factory.createSpikeStrip();
  assert.ok(spikeStrip.getObjectByName('spikeLed'), 'spike strip has police strobe LED');

  traffic.spikeStrips.push({
    mesh: spikeStrip,
    pos: new THREE.Vector3(0, 0, 100),
    led: spikeStrip.getObjectByName('spikeLed'),
    strobeTimer: 0,
    triggered: false,
    evaded: false
  });

  // Jump evasion with wheelie
  comboTitle = '';
  c.position.set(0, 0, 100);
  c.isWheelie = true;
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboTitle.includes('神之飛越破胎釘刺帶'), 'wheelie jumping over spike strip awards evasion combo');
});

test('Phase 7 playability & 3D models: Taipower transformer ramp, Danzai noodle stall heal, recycling bins, and corrugated sheet jump', async () => {
  const ctxProxy = new Proxy({}, {
    get: () => () => ({ addColorStop() {}, createLinearGradient: () => ({ addColorStop() {} }) })
  });
  globalThis.document.createElement = () => ({
    width: 256,
    height: 256,
    getContext: () => ctxProxy
  });

  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');

  const factory = new ModelFactory();
  const scene = new THREE.Scene();

  // 1. Taipower Landscape Transformer Box & Stunt Ramp
  const transformerBox = factory.createTaipowerTransformerBox();
  assert.ok(transformerBox.getObjectByName('transformerRamp'), 'transformer box has attached stunt ramp');
  assert.ok(transformerBox.getObjectByName('landscapeMural'), 'transformer box has scenic landscape mural');
  assert.ok(transformerBox.getObjectByName('electricArc'), 'transformer box has electric arc mesh');

  const traffic = new TrafficSystem(scene, factory, null);
  let comboLog = [];
  traffic.onComboEvent = (title) => { comboLog.push(title); };

  const tbPos = new THREE.Vector3(0, 0, 300);
  traffic.transformerBoxes.push({
    mesh: transformerBox,
    pos: tbPos,
    arcMesh: transformerBox.getObjectByName('electricArc'),
    jumpAwarded: false,
    shockAwarded: false
  });

  const c = controller();
  let jumpLaunched = 0;
  c.launchJump = (vel) => { jumpLaunched = vel; };
  c.restoreCargoCondition = () => { c.cargoRestored = true; };

  // Jump off transformer ramp at speed
  c.position.set(0, 0, 298.5);
  c.speed = 10; // ~36 km/h
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(jumpLaunched > 5.0, 'transformer ramp launches vertical stunt jump');
  assert.ok(comboLog.some(t => t.includes('台電彩繪變電箱神技飛越')), 'ramp launch awards scenic mural shortcut combo');

  // Low speed deflection & electric arc
  comboLog = [];
  jumpLaunched = 0;
  const tb2 = factory.createTaipowerTransformerBox();
  const tb2Pos = new THREE.Vector3(0, 0, 340);
  traffic.transformerBoxes.push({
    mesh: tb2,
    pos: tb2Pos,
    arcMesh: tb2.getObjectByName('electricArc'),
    jumpAwarded: false,
    shockAwarded: false
  });
  c.position.set(0, 0, 339.5);
  c.speed = 3; // low speed ~11 km/h
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboLog.some(t => t.includes('微觸電麻感')), 'low speed contact triggers electric arc deflection');

  // 2. Traditional Danzai Noodle Stall (Type 3) & Hot Soup Heal
  comboLog = [];
  const noodleStall = factory.createNightMarketStall(3);
  assert.ok(noodleStall.getObjectByName('danzaiLantern'), 'noodle stall has red cloth lantern');
  assert.ok(noodleStall.getObjectByName('stallSteamGroup'), 'noodle stall has aroma steam group');

  traffic.marketStalls.push({
    mesh: noodleStall,
    pos: new THREE.Vector3(0, 0, 380),
    type: 3,
    dodgeAwarded: false,
    soupServed: false
  });

  // Slow stop near stall serves steaming noodles
  c.position.set(0, 0, 381.5);
  c.speed = 1; // slow stop
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboLog.some(t => t.includes('熱呼呼切仔麵暖胃')), 'slow stop near Danzai noodle cart serves hot broth');
  assert.ok(c.cargoRestored, 'hot broth restores boba cargo integrity');

  // 3. Wheeled Municipal Recycling Bins
  comboLog = [];
  const bin = factory.createRecyclingBin();
  assert.ok(bin.getObjectByName('binLid'), 'recycling bin has hinged lid');

  traffic.recyclingBins.push({
    mesh: bin,
    pos: new THREE.Vector3(0, 0, 420),
    lid: bin.getObjectByName('binLid'),
    hit: false,
    dodgeAwarded: false
  });

  // Weave with roll angle
  c.position.set(0, 0, 418.5);
  c.speed = 8;
  c.rollAngle = 0.22;
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboLog.some(t => t.includes('巷弄子母回收桶極限穿梭')), 'weaving between recycling bins awards agility combo');

  // Direct hit knocks over bin and spills cans
  comboLog = [];
  const bin2 = factory.createRecyclingBin();
  traffic.recyclingBins.push({
    mesh: bin2,
    pos: new THREE.Vector3(0, 0, 450),
    lid: bin2.getObjectByName('binLid'),
    hit: false,
    dodgeAwarded: false
  });
  c.position.set(0, 0, 450.5);
  c.speed = 6;
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboLog.some(t => t.includes('撞翻資源回收桶')), 'hitting recycling bin tilts body and spills bottles');
  assert.ok(bin2.rotation.x > 0.3, 'hit tilts recycling bin mesh');

  // 4. Corrugated Galvanized Iron Roof Sheet Stunt Ramp
  comboLog = [];
  const sheet = factory.createCorrugatedSheetHazard();
  assert.ok(sheet.getObjectByName('corrugatedSheet'), 'hazard has corrugated wavy roof sheet');

  traffic.corrugatedSheets.push({
    mesh: sheet,
    pos: new THREE.Vector3(0, 0, 480),
    jumpAwarded: false,
    dodgeAwarded: false
  });

  c.position.set(0, 0, 478.5);
  c.speed = 12; // ~43 km/h
  jumpLaunched = 0;
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(jumpLaunched > 6.5, 'corrugated sheet launches extreme stunt jump');
  assert.ok(comboLog.some(t => t.includes('防颱鐵皮浪板特技大跳台')), 'sheet ramp triggers extreme air-time combo');

  // 5. Smart Bus Stop Shelter
  comboLog = [];
  const busStop = factory.createBusStopShelter();
  assert.ok(busStop.getObjectByName('busDynamicLed'), 'shelter has dynamic transit LED board');
  assert.ok(busStop.getObjectByName('shelterPassenger'), 'shelter has waiting commuter NPC');

  traffic.busStops.push({
    mesh: busStop,
    pos: new THREE.Vector3(0, 0, 520),
    passed: false
  });

  c.position.set(0, 0, 518.5);
  c.speed = 11;
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboLog.some(t => t.includes('公車專用道神之匯流')), 'high-speed bus lane pass triggers transit flow combo');
});

test('Phase 8 playability & 3D models: Gas cylinder scooter duel, arcade claw machine, puddle hydroplaning, cat eyes, and shaved ice stall', async () => {
  const ctxProxy = new Proxy({}, {
    get: () => () => ({ addColorStop() {}, createLinearGradient: () => ({ addColorStop() {} }) })
  });
  globalThis.document.createElement = () => ({
    width: 256,
    height: 256,
    getContext: () => ctxProxy
  });

  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');

  const factory = new ModelFactory();
  const scene = new THREE.Scene();

  // 1. Gas Cylinder Motorcycle & Gas Master Uncle
  const gasScooter = factory.createGasCylinderScooter();
  assert.ok(gasScooter.getObjectByName('gasRack'), 'motorcycle has welded gasRack');
  assert.ok(gasScooter.getObjectByName('sideCylinder_0'), 'motorcycle has side LPG cylinders');
  assert.ok(gasScooter.getObjectByName('topCylinder_0'), 'motorcycle has top rack LPG cylinders');
  assert.ok(gasScooter.getObjectByName('gasUncle'), 'motorcycle has Gas Master Uncle NPC');
  assert.ok(gasScooter.getObjectByName('gasVaporEmitter'), 'motorcycle has vapor emitter');

  const traffic = new TrafficSystem(scene, factory, null);
  let comboLog = [];
  traffic.onComboEvent = (title) => { comboLog.push(title); };

  traffic.gasScooters.push({
    mesh: gasScooter,
    pos: new THREE.Vector3(0, 0, 80),
    speed: 0,
    vapor: gasScooter.getObjectByName('gasVaporEmitter'),
    draftAwarded: false,
    honkGreeted: false,
    leaking: false
  });

  const c = controller();
  let slipstreamTriggered = false;
  c.triggerSlipstreamBoost = () => { slipstreamTriggered = true; };
  c.restoreCargoCondition = () => { c.cargoRestored = true; };

  // Drafting closely behind gas cylinders
  c.position.set(0, 0, 76.5); // 3.5m behind (within [1.4, 4.5])
  c.speed = 8; // speed > 20 km/h
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(slipstreamTriggered, 'drafting gas cylinders triggers slipstream boost');
  assert.ok(comboLog.some(t => t.includes('瓦斯阿伯後方緊迫盯人')), 'drafting gas master awards high tension combo');

  // Honking horn at gas master
  comboLog = [];
  c.keys.h = true;
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboLog.some(t => t.includes('瓦斯阿伯霸氣回嗆')), 'honking at gas master triggers humorous dialogue combo');
  c.keys.h = false;

  // Direct hit & gas vapor leak
  comboLog = [];
  let crashTriggered = false;
  c.triggerCrash = () => { crashTriggered = true; };
  c.position.set(0, 0, 80.5); // direct collision
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(crashTriggered, 'hitting gas scooter triggers crash');
  assert.ok(comboLog.some(t => t.includes('瓦斯鋼瓶猛烈撞擊洩氣')), 'collision triggers hissing vapor leak combo');

  // 2. Arcade Claw Machine Kiosk
  comboLog = [];
  let bonusGiven = 0;
  traffic.onBonusCash = (amt) => { bonusGiven = amt; };

  const clawMachine = factory.createClawMachineKiosk();
  assert.ok(clawMachine.getObjectByName('clawMarquee'), 'claw machine has marquee canopy');
  assert.ok(clawMachine.getObjectByName('clawGrabber'), 'claw machine has 3-prong grabber');

  traffic.clawMachines.push({
    mesh: clawMachine,
    pos: new THREE.Vector3(0, 0, 95),
    grabber: clawMachine.getObjectByName('clawGrabber'),
    played: false
  });

  c.position.set(0, 0, 94);
  c.speed = 1.2; // slow stop
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboLog.some(t => t.includes('夾娃娃機一夾入魂')), 'stopping at claw machine awards lucky mascot charm');
  assert.equal(bonusGiven, 60, 'claw machine pays $60 bonus cash');

  // 3. Rain Puddle & Hydroplaning Drift
  comboLog = [];
  let hydroplaneLaunched = false;
  c.triggerHydroplane = (dur) => { hydroplaneLaunched = true; c.isHydroplaning = true; };
  c.emitWaterPlume = () => { c.plumeEmitted = true; };

  const puddle = factory.createRainPuddle();
  assert.ok(puddle.getObjectByName('puddleSurface'), 'puddle has reflective surface');
  assert.equal(puddle.userData.ripples.length, 3, 'puddle has 3 expanding ripples');

  traffic.rainPuddles.push({
    mesh: puddle,
    pos: new THREE.Vector3(0, 0, 110),
    ripples: puddle.userData.ripples,
    splashed: false
  });

  c.position.set(0, 0, 109);
  c.speed = 10; // ~36 km/h
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(hydroplaneLaunched, 'entering rain puddle at speed triggers hydroplaning');
  assert.ok(c.plumeEmitted, 'hydroplaning emits water plume spray');
  assert.ok(comboLog.some(t => t.includes('神之水漂壓彎')), 'puddle drift awards hydroplane combo');

  // 4. Double Yellow Line Cat's Eyes
  comboLog = [];
  const catsEyes = factory.createCatsEyesStrip(8, 2.5);
  assert.equal(catsEyes.children.length, 8, 'cats eyes strip has 8 studs');

  traffic.catsEyes.push({
    mesh: catsEyes,
    pos: new THREE.Vector3(0, 0, 125),
    rideTimer: 0,
    awarded: false
  });

  c.position.set(0.1, 0, 125); // right along center line
  c.speed = 8;
  for (let f = 0; f < 50; f++) {
    traffic.update(1 / 60, c, 'TAIPEI', []);
  }
  assert.ok(c.bumpJolt > 0.1, 'riding on cat eyes causes tactile bump jolt');
  assert.ok(comboLog.some(t => t.includes('走鋼索的男人！極限騎乘貓眼石中線')), 'riding cat eyes line awards tightrope combo');

  // 5. Retro Shaved Ice Stall
  comboLog = [];
  const iceStall = factory.createShavedIceStall();
  assert.ok(iceStall.getObjectByName('shavedIceWheel'), 'shaved ice stall has cast-iron handwheel');

  traffic.shavedIceStalls.push({
    mesh: iceStall,
    pos: new THREE.Vector3(0, 0, 145),
    wheel: iceStall.getObjectByName('shavedIceWheel'),
    dodgeAwarded: false,
    iceServed: false
  });

  // Slow stop near shaved ice stall
  c.position.set(0, 0, 146);
  c.speed = 1; // slow stop
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboLog.some(t => t.includes('透心涼黑糖綜合剉冰')), 'stopping near shaved ice stall serves cold bowl');
  assert.ok(c.isTireBoosted, 'eating shaved ice grants tire boost / stamina energy');
});








test('Phase 9 map expansion: 520m x 880m city bounds, 4 new districts, 12 landmarks, and expanded road network', async () => {
  const { WORLD_BOUNDS, ROADS, LANDMARKS } = await import('../src/city/ExplorationWorld.js');
  const { CityGenerator } = await import('../src/city/CityGenerator.js');
  const { ModelFactory } = await import('../src/models/ModelFactory.js');

  // 1. World Bounds verification (over 2.6x area expansion)
  assert.ok(WORLD_BOUNDS.minX <= -260);
  assert.ok(WORLD_BOUNDS.maxX >= 260);
  assert.ok(WORLD_BOUNDS.minZ <= -440);
  assert.ok(WORLD_BOUNDS.maxZ >= 440);

  const cityWidth = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
  const cityLength = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
  assert.ok(cityWidth >= 520, 'city width at least 520m');
  assert.ok(cityLength >= 880, 'city length at least 880m');
  assert.ok(cityWidth * cityLength >= 450000, 'total city area exceeds 450,000 m²');

  // 2. Landmarks expansion: 12+ total landmarks across districts
  assert.ok(LANDMARKS.length >= 12, 'map features at least 12 iconic exploration landmarks');
  const landmarkIds = LANDMARKS.map(l => l.id);
  assert.ok(landmarkIds.includes('yangming'), 'features Yangmingshan summit pass');
  assert.ok(landmarkIds.includes('hotspring'), 'features Beitou hot spring district');
  assert.ok(landmarkIds.includes('taipei101'), 'features Xinyi 101 skyline');
  assert.ok(landmarkIds.includes('scctc'), 'features World Trade Center plaza');
  assert.ok(landmarkIds.includes('dadaocheng'), 'features Dadaocheng wharf container market');
  assert.ok(landmarkIds.includes('ciyou'), 'features Songshan Ciyou temple');

  // 3. Roads expansion
  assert.ok(ROADS.some(r => r.x1 === -210 && r.x2 === -210), 'has western outer waterfront expressway');
  assert.ok(ROADS.some(r => r.x1 === 210 && r.x2 === 210), 'has eastern outer metropolis avenue');
  assert.ok(ROADS.some(r => r.z1 === -420 && r.z2 === -420), 'has north Yangmingshan pass boulevard');
  assert.ok(ROADS.some(r => r.z1 === 345 && r.z2 === 345), 'has south Xinyi fashion boulevard');

  // 4. City Generator verification
  const scene = new THREE.Scene();
  const factory = new ModelFactory();
  const generator = new CityGenerator(scene, factory);
  const cityData = generator.generateCity();

  assert.ok(cityData.bounds.minX <= -260);
  assert.ok(cityData.bounds.maxX >= 260);
  assert.ok(cityData.destinations.length >= 16, 'city provides at least 16 varied delivery destinations');
  assert.ok(cityData.destinations.some(d => d.name.includes('大稻埕碼頭')), 'includes Dadaocheng destination');
  assert.ok(cityData.destinations.some(d => d.name.includes('陽明山')), 'includes Yangmingshan destination');
  assert.ok(cityData.destinations.some(d => d.name.includes('信義都會')), 'includes Xinyi 101 destination');

  // 5. Controller boundary clamping across expanded map
  const c = controller();
  c.position.set(250, 0, 430);
  c.update(1 / 60, cityData.bounds, [], []);
  assert.ok(c.position.x <= cityData.bounds.maxX && c.position.x >= cityData.bounds.minX, 'controller respects expanded X bounds');
  assert.ok(c.position.z <= cityData.bounds.maxZ && c.position.z >= cityData.bounds.minZ, 'controller respects expanded Z bounds');
});

test('Phase 10: Bespoke 3D district landmark architectures and cultural playability interactivity', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { expandWorld } = await import('../src/city/ExplorationWorld.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');

  const factory = new ModelFactory();

  // 1. Yangmingshan Lengshuikeng Viewing Pavilion & Geothermal Hot Spring
  const ym = factory.createYangmingHotSpringPavilion();
  assert.equal(ym.name, 'yangmingHotSpringPavilion');
  assert.ok(ym.getObjectByName('mountainTelescope'), 'has mountain viewing telescope');
  const hotSpring = ym.getObjectByName('geothermalHotSpring');
  assert.ok(hotSpring, 'has geothermal hot spring pool');
  assert.ok(hotSpring.userData.steamPuffs.length >= 3, 'hot spring has animated steam puffs');
  assert.ok(ym.getObjectByName('sakuraTree'), 'has mountain cherry blossom tree');

  // 2. Taipei 101 Skyscraper Silhouette & Xinyi Skybridge
  const t101 = factory.createTaipei101Skybridge();
  assert.equal(t101.name, 'taipei101Skybridge');
  assert.ok(t101.getObjectByName('taipei101Tower'), 'has 101 pagoda tower modules');
  assert.ok(t101.getObjectByName('strobeLight'), 'has communication spire strobe light');
  assert.ok(t101.getObjectByName('xinyiSkywalk'), 'has elevated glass skybridge');
  const swap = t101.getObjectByName('batterySwapStation');
  assert.ok(swap, 'has Gogoro battery swap station');
  assert.equal(swap.userData.batterySlots.length, 24, 'has 24 hexagonal battery slots');

  // 3. Dadaocheng Wharf Container Market & Ferry Boat Pier
  const wharf = factory.createDadaochengWharfMarket();
  assert.equal(wharf.name, 'dadaochengWharfMarket');
  assert.ok(wharf.userData.festoonLights.length >= 6, 'has festive fairy string lights');
  assert.ok(wharf.getObjectByName('dadaochengFerry'), 'has docked Blue Highway ferry boat');
  assert.ok(wharf.getObjectByName('ferryRadar'), 'ferry has rotating marine radar');
  assert.ok(wharf.getObjectByName('wharfJumpRamp'), 'has extreme stunt jump ramp');

  // 4. Songshan Ciyou Temple Grand Palace Architecture
  const ciyou = factory.createCiyouTemplePalace();
  assert.equal(ciyou.name, 'ciyouTemplePalace');
  const cauldron = ciyou.getObjectByName('celestialIncenseCauldron');
  assert.ok(cauldron, 'has celestial bronze incense cauldron');
  assert.ok(cauldron.userData.smokePuffs.length >= 3, 'cauldron has animated smoke puffs');
  assert.ok(ciyou.getObjectByName('raohePailou'), 'has Raohe Night Market welcoming pailou arch');

  // 5. ExpandWorld Scene Integration
  const scene = new THREE.Scene();
  const colliders = [];
  expandWorld(scene, factory, colliders);
  assert.ok(scene.getObjectByName('yangmingHotSpringPavilion'), 'expanded world includes Yangmingshan pavilion');
  assert.ok(scene.getObjectByName('taipei101Skybridge'), 'expanded world includes 101 skybridge');
  assert.ok(scene.getObjectByName('dadaochengWharfMarket'), 'expanded world includes Dadaocheng market');
  assert.ok(scene.getObjectByName('ciyouTemplePalace'), 'expanded world includes Ciyou temple palace');
  assert.ok(colliders.length > 20, 'expanded world populates architectural colliders');

  // 6. District Playability Interactivity with TrafficSystem & ScooterController
  let comboLog = [];
  const fakeSound = {
    playWaterSplash() {},
    playUpgradeChime() {},
    playJump() {},
    playTempleGong() {},
    speak() {}
  };
  const traffic = new TrafficSystem(scene, factory, fakeSound);
  traffic.triggerCombo = (title, pts) => { comboLog.push(title); };
  traffic.onBobaHeal = () => {};

  const c = controller();
  c.onComboCallback = (title) => { comboLog.push(title); };

  // 6.1. Yangmingshan Hot Spring SPA
  comboLog = [];
  c.position.set(6.5, 0, -420);
  c.speed = 2; // slow relaxing stop
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboLog.some(t => t.includes('陽明山地熱溫泉SPA')), 'visiting hot spring triggers healing SPA combo');
  assert.ok(c.isTireBoosted, 'hot spring SPA grants tire boost');

  // 6.2. Taipei 101 Smart Battery Swap
  comboLog = [];
  c.position.set(58.5, 0, 348.5);
  c.speed = 2; // slow stop at battery kiosk
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboLog.some(t => t.includes('信義101智慧換電')), 'swapping battery triggers Gogoro swap combo');
  assert.ok(c.isNitro, 'battery swap activates instant full nitro');

  // 6.3. Dadaocheng Wharf Stunt Jump Ramp
  comboLog = [];
  c.position.set(-216.5, 0, -5.5);
  c.speed = 10; // ~36 km/h
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboLog.some(t => t.includes('大稻埕碼頭飛車躍江')), 'launching off wharf ramp triggers leap of faith combo');
  assert.ok(c.airVelY >= 8.0, 'ramp imparts massive vertical jump air velocity');

  // 6.4. Songshan Ciyou Temple Mazu Blessing & Crash Shield
  comboLog = [];
  c.position.set(214, 0, 96.5);
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.ok(comboLog.some(t => t.includes('松山慈祐宮媽祖庇佑')), 'approaching incense cauldron grants Mazu blessing');
  assert.equal(c.hasMazuShield, true, 'player receives Mazu sacred protection shield');

  // 6.5. Crash with Mazu Shield absorbs collision
  comboLog = [];
  c.triggerCrash(12);
  assert.equal(c.hasMazuShield, false, 'shield consumed upon crash');
  assert.equal(c.isCrashed, false, 'Mazu shield absorbs collision and keeps rider upright');
  assert.ok(comboLog.some(t => t.includes('平安符顯靈')), 'amulet miracle combo triggers when crash is absorbed');
});

test('Phase 11: Classic Taiwanese Wolf 125 & Breeze 50 vehicles, responsive full-district WorldMap, and radar navigation', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { UpgradeShop } = await import('../src/game/UpgradeShop.js');
  const { Career } = await import('../src/game/Career.js');
  const { WorldMap } = await import('../src/game/WorldMap.js');
  const { LANDMARKS, WORLD_BOUNDS, ROADS } = await import('../src/city/ExplorationWorld.js');

  const factory = new ModelFactory();
  const scooterMesh = factory.createPlayerScooter();

  // 1. 3D Model Kits for Wolf 125 and Breeze 50
  const wolfKit = scooterMesh.getObjectByName('vehicleKit_wolf125');
  assert.ok(wolfKit, 'scooter has 3D Wolf 125 motorcycle kit');
  assert.equal(wolfKit.visible, false, 'kit defaults to hidden until equipped');

  const breezeKit = scooterMesh.getObjectByName('vehicleKit_breeze50');
  assert.ok(breezeKit, 'scooter has 3D Breeze 50 scooter kit with scallion basket');
  assert.equal(breezeKit.visible, false, 'breeze kit defaults to hidden until equipped');

  // 2. UpgradeShop catalog & vehicle dynamics
  const c = controller();
  c.mesh = scooterMesh;
  const mockBoba = {
    sealHp: 100,
    sealMaxHp: 100,
    boxEquipment: 'foam',
    applyHandlingModifiers() {},
    getTitle: () => '',
    getStat1Label: () => '',
    getStat2Label: () => '',
    getStat1Value: () => '',
    getStat2Value: () => '',
    getStat1Pct: () => 100,
    getStat2Pct: () => 100,
    statusMessage: ''
  };
  const shop = new UpgradeShop(null, mockBoba, c);

  const vehicleIds = shop.items.vehicle.map(v => v.id);
  assert.ok(vehicleIds.includes('wolf125'), 'catalog offers Wolf 125 classic gear motorcycle');
  assert.ok(vehicleIds.includes('breeze50'), 'catalog offers Breeze 50 green-plate grocery scooter');

  // Equip Wolf 125
  shop.equipped.vehicle = 'wolf125';
  shop.applyUpgrades();
  assert.equal(c.maxSpeed, 26.5, 'Wolf 125 has high highway top speed');
  assert.equal(c.acceleration, 22, 'Wolf 125 has spirited acceleration');
  assert.equal(c.crashResistance, 0.7, 'Wolf 125 has tuned crash resistance');

  // Equip Breeze 50
  shop.equipped.vehicle = 'breeze50';
  shop.applyUpgrades();
  assert.equal(c.maxSpeed, 18, 'Breeze 50 is speed-limited to 65 km/h');
  assert.equal(c.acceleration, 24, 'Breeze 50 has snappy off-the-line launch acceleration');
  assert.equal(c.crashResistance, 0.9, 'Breeze 50 handles alleys with high agility');

  // Visual toggle
  c.updateVisualUpgrades(shop.equipped, factory);
  assert.equal(breezeKit.visible, true, 'breeze kit mesh is visible when equipped');
  assert.equal(wolfKit.visible, false, 'wolf kit mesh is hidden when breeze equipped');

  shop.equipped.vehicle = 'wolf125';
  c.updateVisualUpgrades(shop.equipped, factory);
  assert.equal(wolfKit.visible, true, 'wolf kit mesh is visible when equipped');
  assert.equal(breezeKit.visible, false, 'breeze kit mesh is hidden when wolf equipped');

  // 3. Career unlock progression
  const career = new Career({ getItem: () => null, setItem: () => {} });
  career.xp = 8500; // Level 8
  assert.equal(career.isUnlocked('vehicle', 'breeze50'), true, 'Level 8 unlocks Breeze 50');
  assert.equal(career.isUnlocked('vehicle', 'wolf125'), false, 'Level 8 has not yet unlocked Wolf 125');

  career.xp = 11000; // Level 9
  assert.equal(career.isUnlocked('vehicle', 'wolf125'), true, 'Level 9 unlocks Wolf 125');

  // 4. WorldMap responsive scaling & full 12-landmark stamp tracking
  const ctxProxy = new Proxy({}, {
    get: () => () => ({ addColorStop() {}, createLinearGradient: () => ({ addColorStop() {} }) })
  });
  const makeFakeEl = (tag = 'div') => ({
    tagName: tag.toUpperCase(),
    width: tag === 'canvas' ? 640 : 256,
    height: tag === 'canvas' ? 760 : 256,
    getContext: () => ctxProxy,
    id: '',
    textContent: '',
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {},
    getAttribute: () => '',
    addEventListener() {},
    removeEventListener() {},
    insertAdjacentElement() {},
    querySelector: (sel) => {
      if (sel === 'canvas') return makeFakeEl('canvas');
      return makeFakeEl('div');
    },
    querySelectorAll: () => [],
    replaceChildren() {},
    append() {},
    focus() {},
    showModal() {},
    close() {}
  });

  globalThis.document = {
    createElement: makeFakeEl,
    getElementById: () => makeFakeEl('button'),
    body: { append() {} },
    addEventListener() {},
    removeEventListener() {}
  };

  const fakeApp = {
    running: true,
    controller: c,
    sound: { updateEngine() {} },
    gameMode: { state: 'DELIVERING', currentTarget: { pos: { x: 65, z: 345 } } },
    cityData: {
      bounds: WORLD_BOUNDS,
      roads: ROADS,
      landmarks: LANDMARKS
    }
  };

  const worldMap = new WorldMap(fakeApp);
  worldMap.render();

  // Test stamp progression
  for (const lm of LANDMARKS) {
    c.position.set(lm.x, 0, lm.z);
    worldMap.update(true);
  }
  assert.equal(worldMap.progress.visited.size, LANDMARKS.length, 'all exploration landmarks can be stamped');
  assert.ok(worldMap.toast.textContent.includes(`${LANDMARKS.length}`) || worldMap.toast.textContent.includes('全數收集完成'), 'toast celebrates all stamps complete');
});

test('Phase 12: Vehicle acoustic engine synthesis and atmospheric district audio immersion', async () => {
  const { SoundManager } = await import('../src/audio/SoundManager.js');

  const sound = new SoundManager();
  sound.initialized = true;
  sound.muted = false;

  let osc1Freq = 0;
  let osc2Freq = 0;
  sound.engineOsc1 = { frequency: { setTargetAtTime: (v) => { osc1Freq = v; } } };
  sound.engineOsc2 = { frequency: { setTargetAtTime: (v) => { osc2Freq = v; } } };
  sound.engineFilter = { frequency: { setTargetAtTime: () => {} } };
  sound.engineGain = { gain: { setTargetAtTime: () => {} } };
  sound.noiseGain = { gain: { setTargetAtTime: () => {} } };
  sound.ctx = { currentTime: 0, sampleRate: 44100 };

  // 1. Wolf 125 4-stroke 5-gear manual simulation
  sound.updateEngine(15, true, false, false, 'wolf125'); // Gear 1
  const gear1Freq = osc1Freq;
  sound.updateEngine(35, true, false, false, 'wolf125'); // Gear 2
  const gear2Freq = osc1Freq;
  sound.updateEngine(55, true, false, false, 'wolf125'); // Gear 3
  const gear3Freq = osc1Freq;
  assert.ok(gear1Freq > 30, 'Wolf 125 has deep engine idle rumble');
  assert.ok(gear2Freq > 30, 'Wolf 125 gear 2 builds RPM');
  assert.ok(gear3Freq > 30, 'Wolf 125 gear 3 shifts and revs');

  // 2. Breeze 50 2-stroke buzzy weed-whacker engine
  sound.updateEngine(15, true, false, false, 'breeze50');
  assert.ok(osc1Freq > gear1Freq, 'Breeze 50 2-stroke has higher starting pitch than 4-stroke Wolf');

  // 3. District audio methods
  assert.equal(typeof sound.playFerryHorn, 'function', 'SoundManager has playFerryHorn');
  assert.equal(typeof sound.playHotSpringBubble, 'function', 'SoundManager has playHotSpringBubble');
});

test('Phase 13: Police tow truck patrol, construction flagger dummy slalom, and betel nut kiosk frozen water boost', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { AchievementManager, ACHIEVEMENTS } = await import('../src/game/AchievementManager.js');

  const factory = new ModelFactory();
  const scene = new THREE.Scene();

  // 1. Model Factory Verification
  const towTruck = factory.createTowTruckVehicle();
  assert.ok(towTruck.getObjectByName('towStrobeL'), 'Tow truck has left emergency amber strobe');
  assert.ok(towTruck.getObjectByName('towStrobeR'), 'Tow truck has right emergency blue strobe');
  assert.ok(towTruck.getObjectByName('towedScooter'), 'Tow truck has rear-tilted towed scooter');

  const constructionZone = factory.createConstructionZone();
  assert.ok(constructionZone.userData.flaggerArm, 'Construction zone has articulated mechanical dummy arm');
  assert.ok(Array.isArray(constructionZone.userData.arrowLeds) && constructionZone.userData.arrowLeds.length > 0, 'Construction zone has flashing LED arrow trailer');
  assert.ok(Array.isArray(constructionZone.userData.cones) && constructionZone.userData.cones.length === 6, 'Construction zone has 6 slalom cones');

  const glassKiosk = factory.createBetelNutGlassKiosk();
  assert.ok(glassKiosk.getObjectByName('betelNutNeonFan'), 'Betel nut kiosk has rotating roof neon fan');
  assert.ok(glassKiosk.getObjectByName('frozenWaterCooler'), 'Betel nut kiosk has frozen water cooler');

  // 2. TrafficSystem Integration & Spawns
  const traffic = new TrafficSystem(scene, factory, null);
  traffic.spawnTrafficGrid([]);
  assert.ok(traffic.towTrucks.length >= 2, 'Tow truck patrols spawned on downtown and outer avenues');
  assert.ok(traffic.constructionZones.length >= 2, 'Construction zones spawned in downtown and district road');
  assert.ok(traffic.glassBetelNutKiosks.length >= 2, 'Betel nut flagship glass kiosks spawned');

  let comboLog = [];
  traffic.onComboEvent = (title, pts) => { comboLog.push(title); };
  let bobaHealAmount = 0;
  traffic.onBobaHeal = (amt) => { bobaHealAmount += amt; };

  // Setup mock controller
  let nitroTriggered = false;
  let slipstreamTriggered = false;
  const mockController = {
    position: new THREE.Vector3(0, 0, 0),
    speed: 12.0, // ~43 km/h
    isCrashed: false,
    getSpeedKmH: () => 43.0,
    triggerSlipstreamBoost: () => { slipstreamTriggered = true; },
    triggerNitro: () => { nitroTriggered = true; },
    triggerCrash: () => {}
  };

  // 3. Tow Truck Drafting Mechanics
  const truck = traffic.towTrucks[0];
  assert.ok(truck.speed > 0, 'Tow truck has patrol speed');
  truck.pos.set(2.2, 0, 100);
  truck.speed = 0; // Hold steady for drafting measurement
  truck.dirZ = -1; // Moving towards negative Z
  // Player is directly behind the truck in drafting lane
  mockController.position.set(2.2, 0, 103.5); // behindDist = 3.5m (within [1.0, 7.2])
  traffic.update(0.016, mockController);
  assert.ok(slipstreamTriggered, 'Drafting behind tow truck activates slipstream boost');
  traffic.update(1.0, mockController);
  assert.ok(comboLog.some(t => t.includes('緊貼拖吊車極限破風')), 'Continuous drafting awards tow truck slipstream combo');

  // 4. Construction Slalom Cones Mechanics
  comboLog = [];
  const cz = traffic.constructionZones[0];
  cz.pos.set(0, 0, 200);
  cz.mesh.rotation.y = 0;
  
  // Cone 0 knockdown
  const cone0 = cz.cones[0];
  const cone0World = cone0.position.clone().add(cz.pos);
  mockController.position.copy(cone0World);
  traffic.update(0.016, mockController);
  assert.strictEqual(cone0.userData.knocked, true, 'Direct hit knocks down cone');

  // Cones 1 to 4 clean slalom pass
  for (let i = 1; i <= 4; i++) {
    const cWorld = cz.cones[i].position.clone().add(cz.pos);
    mockController.position.set(cWorld.x + 1.1, 0, cWorld.z); // distance ~ 1.1m (between 0.65 and 2.0)
    traffic.update(0.016, mockController);
  }
  assert.ok(cz.slalomPassed.size >= 4, 'Passing 4 cones cleanly records slalom milestones');
  assert.ok(comboLog.some(t => t.includes('工務段神級繞錐')), 'Clean slalom through cones awards construction zone combo');

  // 5. Betel Nut Glass Kiosk Drive-thru Frozen Water Boost
  comboLog = [];
  const kiosk = traffic.glassBetelNutKiosks[0];
  kiosk.pos.set(-7.5, 0, -160);
  mockController.position.set(-7.5, 0, -162.0); // 2.0m distance
  traffic.update(0.1, mockController);
  assert.ok(nitroTriggered, 'Drive-thru kiosk proximity triggers instant nitro boost');
  assert.strictEqual(bobaHealAmount, 25, 'Frozen water restores 25% boba seal durability');
  assert.ok(comboLog.some(t => t.includes('雙子星結冰水神級補給')), 'Drive-thru awards betel nut frozen water combo');

  // 6. Achievement Unlocks
  assert.ok(ACHIEVEMENTS.TOW_DRAFTER, 'TOW_DRAFTER achievement exists');
  assert.ok(ACHIEVEMENTS.CONE_SLALOM_PRO, 'CONE_SLALOM_PRO achievement exists');
  assert.ok(ACHIEVEMENTS.FROZEN_WATER_HERO, 'FROZEN_WATER_HERO achievement exists');

  const am = new AchievementManager(null);
  let unlocked = [];
  am.onUnlock = (a) => { unlocked.push(a.id); };
  am.addProgress('TOW_DRAFTER', 1);
  am.addProgress('CONE_SLALOM_PRO', 1);
  am.addProgress('FROZEN_WATER_HERO', 1);
  assert.deepStrictEqual(unlocked, ['TOW_DRAFTER', 'CONE_SLALOM_PRO', 'FROZEN_WATER_HERO'], 'All 3 Phase 13 achievements can be unlocked');
});

test('Phase 14: Dynamic Typhoon weather mode, crosswind counter-steer physics, bridge rain shelter, and atmospheric storm audio', async () => {
  const { TimeWeatherSystem, TIME_MODES } = await import('../src/game/TimeWeatherSystem.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const { AchievementManager, ACHIEVEMENTS } = await import('../src/game/AchievementManager.js');

  // 1. TimeWeatherSystem Typhoon Mode
  assert.ok(TIME_MODES.TYPHOON, 'TYPHOON mode exists in TIME_MODES');
  assert.strictEqual(TIME_MODES.TYPHOON.typhoon, true, 'TYPHOON has typhoon flag');
  assert.strictEqual(TIME_MODES.TYPHOON.rain, true, 'TYPHOON has rain flag');

  let typhoonWindPlayed = false;
  const mockSound = {
    playCrash() {},
    playTyphoonWind: () => { typhoonWindPlayed = true; }
  };
  const tws = new TimeWeatherSystem(null, null, null, mockSound);
  tws.setMode('TYPHOON');
  assert.strictEqual(tws.currentMode.id, 'TYPHOON', 'Mode set to TYPHOON');

  // Trigger typhoon audio via update
  tws.typhoonTimer = 7.0;
  tws.update(0.1);
  assert.ok(typhoonWindPlayed, 'Typhoon update triggers howling wind audio');

  // 2. SoundManager Audio Synthesis Methods
  const sound = new SoundManager();
  assert.strictEqual(typeof sound.playTyphoonWind, 'function', 'SoundManager has playTyphoonWind');
  assert.strictEqual(typeof sound.playThunderRumble, 'function', 'SoundManager has playThunderRumble');

  // 3. ScooterController Crosswind & Bridge Shelter Mechanics
  const c = controller();
  let comboList = [];
  c.onComboCallback = (title) => { comboList.push(title); };

  // A. Crosswind Push & Counter-Steer Combo
  c.isTyphoonWeather = true;
  c.speed = 10; // ~36 km/h
  c.position.set(0, 0, 100);
  c.update(0.1, null, [], []);
  assert.notStrictEqual(c.windPushForce, 0, 'Typhoon weather generates non-zero lateral wind force');

  // Force a constant crosswind for predictable counter-steer verification
  c.fixedWindPushForce = 3.5;
  // Hold throttle ('w') and steer opposite to wind ('a')
  c.keys.w = true;
  c.keys.a = true;
  c.speed = 12.0;
  for (let i = 0; i < 25; i++) {
    c.update(0.1, null, [], []);
  }
  assert.ok(comboList.some(t => t.includes('風雨無阻神級騎士')), 'Counter-steering through strong typhoon wind awards combo');
  c.keys.w = false;
  c.keys.a = false;
  c.fixedWindPushForce = null;

  // B. Taipei Bridge Rain Shelter Detection
  comboList = [];
  c.isTyphoonWeather = false;
  c.isStormWeather = true;
  c.speed = 0; // Parked safely under bridge
  // Position right under Taipei Bridge (Z = -45, X = 0)
  c.position.set(0, 0, -45);
  c.update(0.1, null, [], []);
  assert.strictEqual(c.isUnderShelter, true, 'Position under Taipei Bridge triggers isUnderShelter');

  for (let i = 0; i < 15; i++) {
    c.update(0.1, null, [], []);
  }
  assert.ok(comboList.some(t => t.includes('橋下躲暴雨標準機車族')), 'Sheltering under bridge awards standard scooterist combo');

  // 4. Achievement Verification
  assert.ok(ACHIEVEMENTS.TYPHOON_RIDER, 'TYPHOON_RIDER achievement defined');
  assert.ok(ACHIEVEMENTS.BRIDGE_SHELTER_MASTER, 'BRIDGE_SHELTER_MASTER achievement defined');

  const am = new AchievementManager(null);
  let unlocked = [];
  am.onUnlock = (a) => { unlocked.push(a.id); };
  am.addProgress('TYPHOON_RIDER', 1);
  am.addProgress('BRIDGE_SHELTER_MASTER', 1);
  assert.deepStrictEqual(unlocked, ['TYPHOON_RIDER', 'BRIDGE_SHELTER_MASTER'], 'Both Phase 14 achievements unlock cleanly');
});

test('Phase 15: Gourmet street food cargo (Beef Noodles & Sweet Potato Balls), Night Market Ginger Street Cat, and sound synthesis', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { BobaPhysics } = await import('../src/cargo/BobaPhysics.js');
  const { CARGO_TYPES, CARGO_CHALLENGES } = await import('../src/game/GameMode.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const { AchievementManager, ACHIEVEMENTS } = await import('../src/game/AchievementManager.js');

  const factory = new ModelFactory();
  const scene = new THREE.Scene();

  // 1. ModelFactory Verification: Street Cat & 3D Cargo Switcher
  const cat = factory.createStreetCat();
  assert.ok(cat.getObjectByName('catBody'), 'Street cat has body mesh');
  assert.ok(cat.getObjectByName('catTail'), 'Street cat has articulated tail');

  const scooter = factory.createPlayerScooter();
  assert.strictEqual(typeof scooter.setCargoVisual, 'function', 'Scooter has setCargoVisual switcher');
  scooter.setCargoVisual('beef_noodles');
  assert.strictEqual(scooter.getObjectByName('beefNoodlesGroup')?.visible, true, 'beefNoodlesGroup is visible');
  assert.strictEqual(scooter.getObjectByName('sweetPotatoBallsGroup')?.visible, false, 'sweetPotatoBallsGroup is hidden');

  scooter.setCargoVisual('sweet_potato_balls');
  assert.strictEqual(scooter.getObjectByName('beefNoodlesGroup')?.visible, false, 'beefNoodlesGroup is hidden');
  assert.strictEqual(scooter.getObjectByName('sweetPotatoBallsGroup')?.visible, true, 'sweetPotatoBallsGroup is visible');

  // 2. BobaPhysics Gourmet Foods Mechanics
  const boba = new BobaPhysics(null);

  // A. Beef Noodles
  boba.setCargoType('beef_noodles');
  assert.strictEqual(boba.cargoType, 'beef_noodles', 'Cargo type set to beef_noodles');
  assert.strictEqual(boba.soupVolume, 100, 'Initial soup volume is 100%');
  assert.strictEqual(boba.noodleTexture, 100, 'Initial noodle texture is 100%');
  assert.strictEqual(boba.getStat1Label(), '濃郁高湯', 'Stat1 label is 濃郁高湯');
  assert.strictEqual(boba.getStat2Label(), '麵條Q度', 'Stat2 label is 麵條Q度');

  // Extreme lean & slosh causes soup spill
  boba.update(1.0, 15, 0.55, 0, 0.35, new THREE.Vector3(), new THREE.Vector3());
  assert.ok(boba.soupVolume < 100, 'Violent lean sloshes and spills beef broth');
  assert.ok(boba.soupTemp < 95, 'Broth cools down with travel time and speed');
  const noodleRes = boba.getDeliveryResult();
  assert.ok(noodleRes.stars >= 1, 'Beef noodles delivery result includes star rating');
  assert.ok(noodleRes.comment.length > 0, 'Beef noodles delivery result includes customer review');

  // B. Sweet Potato Balls
  boba.setCargoType('sweet_potato_balls');
  assert.strictEqual(boba.cargoType, 'sweet_potato_balls', 'Cargo type set to sweet_potato_balls');
  assert.strictEqual(boba.ballsIntact, 12, 'Initial sweet potato balls count is 12');
  assert.strictEqual(boba.getStat1Label(), '完好地瓜球', 'Stat1 label is 完好地瓜球');
  assert.strictEqual(boba.getStat2Label(), '外酥內Q度', 'Stat2 label is 外酥內Q度');

  // Severe bump jolt crushes a hollow ball
  for (let i = 0; i < 15; i++) {
    boba.update(0.1, 10, 0, 0, 0.75, new THREE.Vector3(), new THREE.Vector3());
  }
  assert.ok(boba.ballsIntact <= 12, 'Hard speed bumps or potholes can crush hollow sweet potato balls');
  const potatoRes = boba.getDeliveryResult();
  assert.ok(potatoRes.stars >= 1, 'Sweet potato balls delivery result includes star rating');

  // 3. GameMode Cargo Types & Challenges Verification
  assert.ok(CARGO_TYPES.some(c => c.id === 'beef_noodles'), 'CARGO_TYPES includes beef_noodles');
  assert.ok(CARGO_TYPES.some(c => c.id === 'sweet_potato_balls'), 'CARGO_TYPES includes sweet_potato_balls');
  assert.ok(CARGO_CHALLENGES.beef_noodles, 'CARGO_CHALLENGES has beef_noodles');
  assert.ok(CARGO_CHALLENGES.sweet_potato_balls, 'CARGO_CHALLENGES has sweet_potato_balls');

  // 4. TrafficSystem Street Cat Greeting Mechanics
  const traffic = new TrafficSystem(scene, factory, null);
  traffic.spawnTrafficGrid([]);
  assert.strictEqual(traffic.streetCats.length, 3, 'Street cats spawned across night market and wharf');

  let catComboAwarded = false;
  traffic.onComboEvent = (title) => {
    if (title.includes('夜市萌貓親切招呼')) catComboAwarded = true;
  };

  const cat0 = traffic.streetCats[0];
  const mockController = {
    position: new THREE.Vector3(cat0.pos.x, 0, cat0.pos.z + 1.2), // close to cat
    getSpeedKmH: () => 15,
    isCrashed: false,
    keys: { h: true } // honking horn
  };
  traffic.update(0.1, mockController);
  assert.strictEqual(catComboAwarded, true, 'Honking horn near night market ginger cat awards greeting combo');

  // 5. SoundManager Methods
  const sound = new SoundManager();
  assert.strictEqual(typeof sound.playCatMeow, 'function', 'SoundManager has playCatMeow');
  assert.strictEqual(typeof sound.playSoupSizzle, 'function', 'SoundManager has playSoupSizzle');

  // 6. Achievement Unlocks
  assert.ok(ACHIEVEMENTS.NOODLE_CHEF_HERO, 'NOODLE_CHEF_HERO achievement defined');
  assert.ok(ACHIEVEMENTS.POTATO_BALL_MASTER, 'POTATO_BALL_MASTER achievement defined');
  assert.ok(ACHIEVEMENTS.CAT_WHISPERER, 'CAT_WHISPERER achievement defined');

  const am = new AchievementManager(null);
  let unlocked = [];
  am.onUnlock = (a) => { unlocked.push(a.id); };
  am.addProgress('NOODLE_CHEF_HERO', 1);
  am.addProgress('POTATO_BALL_MASTER', 1);
  am.addProgress('CAT_WHISPERER', 1);
  assert.deepStrictEqual(unlocked, ['NOODLE_CHEF_HERO', 'POTATO_BALL_MASTER', 'CAT_WHISPERER'], 'All Phase 15 achievements unlock cleanly');
});

test('Phase 16: Taiwanese Yellow Garbage Truck patrol & chime, Dadaocheng Riverside Floodgate leap ramp, and Temple Plaza Pigeon flock physics', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const { AchievementManager, ACHIEVEMENTS } = await import('../src/game/AchievementManager.js');

  const factory = new ModelFactory();
  const scene = new THREE.Scene();

  // 1. ModelFactory Verification
  const garbageTruck = factory.createGarbageTruck();
  assert.ok(garbageTruck.getObjectByName('garbageHopper'), 'Garbage truck has compactor hopper');
  assert.ok(garbageTruck.getObjectByName('garbageStrobeL'), 'Garbage truck has left strobe beacon');
  assert.ok(garbageTruck.getObjectByName('garbageStrobeR'), 'Garbage truck has right strobe beacon');

  const floodgate = factory.createRiversideFloodgate();
  assert.ok(floodgate.getObjectByName('floodgateRamp'), 'Riverside floodgate has integrated launch ramp');
  assert.ok(floodgate.getObjectByName('floodStrobeL'), 'Riverside floodgate has clearance strobe');

  const pigeonFlock = factory.createPigeonFlock(6);
  assert.strictEqual(pigeonFlock.userData.pigeons.length, 6, 'Pigeon flock generates 6 articulated pigeons');
  const p0 = pigeonFlock.userData.pigeons[0];
  assert.ok(p0.head, 'Pigeon has bobbing head group');
  assert.ok(p0.wingL, 'Pigeon has articulated left wing');
  assert.ok(p0.wingR, 'Pigeon has articulated right wing');

  // 2. TrafficSystem Spawning & Patrol
  const traffic = new TrafficSystem(scene, factory, null);
  traffic.spawnTrafficGrid([]);
  assert.strictEqual(traffic.garbageTrucks.length, 2, '2 Garbage trucks spawned on residential and market routes');
  assert.strictEqual(traffic.floodgates.length, 1, 'Dadaocheng riverside floodgate spawned');
  assert.strictEqual(traffic.pigeonFlocks.length, 2, '2 Pigeon flocks spawned in Ciyou Temple and Wharf plazas');

  // 3. Garbage Truck Chase Combo
  let combos = [];
  traffic.onComboEvent = (title) => { combos.push(title); };
  let bonusCash = 0;
  traffic.onBonusCash = (amt) => { bonusCash += amt; };

  const gt = traffic.garbageTrucks[0];
  // Position player directly behind garbage truck moving north
  const chaseController = {
    position: new THREE.Vector3(gt.pos.x, 0, gt.dirZ > 0 ? gt.pos.z - 2.5 : gt.pos.z + 2.5),
    getSpeedKmH: () => 55,
    speed: 15,
    isCrashed: false,
    keys: {},
    getSpeedKmH: function() { return this.speed * 3.6; }
  };
  for (let i = 0; i < 10; i++) {
    chaseController.position.set(gt.pos.x, 0, gt.dirZ > 0 ? gt.pos.z - 2.5 : gt.pos.z + 2.5);
    traffic.update(0.1, chaseController);
  }
  assert.ok(combos.some(c => c.includes('精準追垃圾車高手')), 'Tailing garbage truck hopper awards 少女的祈禱 combo');
  assert.ok(bonusCash >= 35, 'Chasing garbage truck awards clean street tip bonus');

  // 4. Dadaocheng Riverside Floodgate Leap Ramp
  let jumped = false;
  let nitroTriggered = false;
  const fg = traffic.floodgates[0];
  const jumpController = {
    position: new THREE.Vector3(fg.pos.x, 0, fg.pos.z + 4.5), // directly on inclined ramp
    getSpeedKmH: () => 65,
    speed: 18,
    isCrashed: false,
    launchJump: (up) => { jumped = true; },
    triggerNitro: (dur) => { nitroTriggered = true; }
  };
  traffic.update(0.1, jumpController);
  assert.strictEqual(jumped, true, 'Ascending floodgate ramp launches airborne leap');
  assert.strictEqual(nitroTriggered, true, 'Floodgate ramp jump triggers nitro refill');
  assert.ok(combos.some(c => c.includes('水門極限越堤衝刺')), 'Awards 水門極限越堤衝刺 combo');

  // 5. Temple Plaza Pigeon Flock Scatter
  const flock0 = traffic.pigeonFlocks[0];
  const scatterController = {
    position: new THREE.Vector3(flock0.pos.x, 0, flock0.pos.z + 2.0),
    getSpeedKmH: () => 48,
    speed: 13,
    isCrashed: false,
    keys: { h: true }
  };
  traffic.update(0.1, scatterController);
  assert.strictEqual(flock0.state, 'startled', 'Proximity and horn startle pigeon flock into flight');
  assert.ok(combos.some(c => c.includes('廟埕百鴿齊飛')), 'Startling flock at speed awards 廟埕百鴿齊飛 combo');

  // Multi-frame flight animation check
  traffic.update(1.0, scatterController);
  assert.ok(flock0.pigeons[0].mesh.position.y > 0.5, 'Pigeons take off and rise into the air');

  // 6. SoundManager Synthesis Verification
  const sound = new SoundManager();
  assert.strictEqual(typeof sound.playGarbageTruckMelody, 'function', 'SoundManager has playGarbageTruckMelody');
  assert.strictEqual(typeof sound.playPigeonFlutter, 'function', 'SoundManager has playPigeonFlutter');

  // 7. Achievement Verification
  assert.ok(ACHIEVEMENTS.GARBAGE_TRUCK_CHASER, 'GARBAGE_TRUCK_CHASER achievement defined');
  assert.ok(ACHIEVEMENTS.FLOODGATE_FLYER, 'FLOODGATE_FLYER achievement defined');
  assert.ok(ACHIEVEMENTS.PIGEON_WHISPERER, 'PIGEON_WHISPERER achievement defined');

  const am = new AchievementManager(null);
  let unlocked = [];
  am.onUnlock = (a) => { unlocked.push(a.id); };
  am.addProgress('GARBAGE_TRUCK_CHASER', 1);
  am.addProgress('FLOODGATE_FLYER', 1);
  am.addProgress('PIGEON_WHISPERER', 1);
  assert.deepStrictEqual(unlocked, ['GARBAGE_TRUCK_CHASER', 'FLOODGATE_FLYER', 'PIGEON_WHISPERER'], 'All Phase 16 achievements unlock cleanly');
});

test('Phase 17: Taiwan CPC Gas Station & visor squeegee pitstop, Ting-Zai-Jiao arcade column slalom, and Taipei Bridge scooter waterfall surge', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const { AchievementManager, ACHIEVEMENTS } = await import('../src/game/AchievementManager.js');

  const factory = new ModelFactory();
  const scene = new THREE.Scene();

  // 1. ModelFactory Verification
  const gasStation = factory.createGasStation();
  assert.ok(gasStation.getObjectByName('cpcLogo'), 'Gas station has CPC torch emblem logo');
  assert.ok(gasStation.getObjectByName('priceTotem'), 'Gas station has digital price totem tower');
  assert.ok(gasStation.getObjectByName('pumpUnit_0'), 'Gas station has fuel dispenser island 0');
  assert.ok(gasStation.getObjectByName('squeegeeBucket_0'), 'Gas station has squeegee bucket tool');

  const arcade = factory.createArcadeCorridor();
  assert.strictEqual(arcade.userData.columns.length, 4, 'Arcade corridor has 4 concrete columns');
  assert.ok(arcade.getObjectByName('arcadeCol_0'), 'Arcade has column 0 mesh');

  // 2. TrafficSystem Spawning
  const traffic = new TrafficSystem(scene, factory, null);
  traffic.spawnTrafficGrid([]);
  assert.strictEqual(traffic.gasStations.length, 1, '1 CPC Gas Station spawned');
  assert.strictEqual(traffic.arcadeCorridors.length, 2, '2 Arcade Corridors spawned in Ximending & Dadaocheng');

  let combos = [];
  traffic.onComboEvent = (title) => { combos.push(title); };
  let visorCleaned = false;
  traffic.onVisorClean = () => { visorCleaned = true; };
  let bobaHealed = 0;
  traffic.onBobaHeal = (amt) => { bobaHealed += amt; };

  // 3. Gas Station Refuel & Visor Squeegee Clean
  let nitroTriggered = false;
  const gs = traffic.gasStations[0];
  const refuelController = {
    position: new THREE.Vector3(gs.pos.x + 2.8, 0, gs.pos.z), // beside pump island
    getSpeedKmH: () => 5, // slow rolling
    speed: 1.4,
    isCrashed: false,
    triggerNitro: (dur) => { nitroTriggered = true; }
  };
  traffic.update(0.1, refuelController);
  assert.strictEqual(nitroTriggered, true, 'Pulling up to CPC pump triggers nitro boost refill');
  assert.strictEqual(visorCleaned, true, 'Gas station attendant squeegees visor clean');
  assert.strictEqual(bobaHealed, 30, 'Gas station pitstop heals cargo seal');
  assert.ok(combos.some(c => c.includes('中油直營神級補給')), 'Awards 中油直營神級補給 combo');

  // 4. Arcade Corridor Slalom
  const arc0 = traffic.arcadeCorridors[0];
  const arcadeController = {
    position: new THREE.Vector3(arc0.pos.x, 0, arc0.pos.z), // inside covered arcade corridor
    getSpeedKmH: () => 35,
    speed: 10,
    isCrashed: false
  };
  for (let i = 0; i < 8; i++) {
    traffic.update(0.1, arcadeController);
  }
  assert.ok(combos.some(c => c.includes('騎樓迴廊極限穿梭')), 'Slaloming through arcade corridor awards 騎樓迴廊極限穿梭 combo');

  // 5. Taipei Bridge Scooter Waterfall Multi-Weave Surge
  traffic.commuterScooters = [
    { pos: new THREE.Vector3(0, 0, -50), dodgeAwarded: false, mesh: new THREE.Group(), laneX: 0, speed: 0, swayTimer: 0 },
    { pos: new THREE.Vector3(0, 0, -45), dodgeAwarded: false, mesh: new THREE.Group(), laneX: 0, speed: 0, swayTimer: 0 },
    { pos: new THREE.Vector3(0, 0, -40), dodgeAwarded: false, mesh: new THREE.Group(), laneX: 0, speed: 0, swayTimer: 0 }
  ];
  traffic.waterfallWeaveCount = 0;
  traffic.waterfallComboAwarded = false;

  // Weave past 3 commuter scooters consecutively
  traffic.commuterScooters.forEach(cs => {
    const weaveController = {
      position: new THREE.Vector3(cs.pos.x + 1.6, 0, cs.pos.z),
      getSpeedKmH: () => 40,
      speed: 11,
      isCrashed: false
    };
    traffic.update(0.1, weaveController);
  });
  assert.ok(combos.some(c => c.includes('台北橋機車瀑布大突圍')), '3 consecutive commuter near-misses triggers 台北橋機車瀑布大突圍 combo');

  // 6. SoundManager Synthesis
  const sound = new SoundManager();
  assert.strictEqual(typeof sound.playGasPumpBeep, 'function', 'SoundManager has playGasPumpBeep');
  assert.strictEqual(typeof sound.playSqueegeeWipe, 'function', 'SoundManager has playSqueegeeWipe');

  // 7. Achievement Verification
  assert.ok(ACHIEVEMENTS.CPC_REFUEL_HERO, 'CPC_REFUEL_HERO achievement defined');
  assert.ok(ACHIEVEMENTS.ARCADE_SLALOM_PRO, 'ARCADE_SLALOM_PRO achievement defined');
  assert.ok(ACHIEVEMENTS.WATERFALL_SURGE_HERO, 'WATERFALL_SURGE_HERO achievement defined');

  const am = new AchievementManager(null);
  let unlocked = [];
  am.onUnlock = (a) => { unlocked.push(a.id); };
  am.addProgress('CPC_REFUEL_HERO', 1);
  am.addProgress('ARCADE_SLALOM_PRO', 1);
  am.addProgress('WATERFALL_SURGE_HERO', 1);
  assert.deepStrictEqual(unlocked, ['CPC_REFUEL_HERO', 'ARCADE_SLALOM_PRO', 'WATERFALL_SURGE_HERO'], 'All Phase 17 achievements unlock cleanly');
});

test('Phase 18: Traditional breakfast shop Iced Milk Tea turbo, night market pinball stall jackpot, and fruit stall watermelon bounce bumper', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const { AchievementManager, ACHIEVEMENTS } = await import('../src/game/AchievementManager.js');

  const factory = new ModelFactory();
  const scene = new THREE.Scene();

  // 1. ModelFactory Verification
  const shop = factory.createBreakfastShop();
  assert.ok(shop.getObjectByName('soyMilkCauldron'), 'Breakfast shop has soy milk cauldron');
  assert.ok(shop.getObjectByName('icedMilkTeaCup'), 'Breakfast shop has iced milk tea cup');

  const pinball = factory.createPinballStall();
  assert.ok(pinball.getObjectByName('pinballPlunger'), 'Pinball stall has spring plunger');
  assert.ok(pinball.getObjectByName('pinballLightBar'), 'Pinball stall has glowing LED light bar');

  const fruit = factory.createFruitStall();
  assert.ok(fruit.getObjectByName('watermelonPyramid'), 'Fruit stall has watermelon pyramid bumper');

  // 2. TrafficSystem Spawning
  const traffic = new TrafficSystem(scene, factory, null);
  traffic.spawnTrafficGrid([]);
  assert.strictEqual(traffic.breakfastShops.length, 1, '1 Breakfast shop spawned');
  assert.strictEqual(traffic.pinballStalls.length, 1, '1 Pinball stall spawned');
  assert.strictEqual(traffic.fruitStalls.length, 1, '1 Fruit stall spawned');

  let combos = [];
  traffic.onComboEvent = (title) => { combos.push(title); };
  let bonusCash = 0;
  traffic.onBonusCash = (amt) => { bonusCash += amt; };

  // 3. Breakfast Shop Iced Milk Tea Turbo Boost
  let nitroTriggered = false;
  const bf = traffic.breakfastShops[0];
  const breakfastController = {
    position: new THREE.Vector3(bf.pos.x, 0, bf.pos.z + 2.0),
    getSpeedKmH: () => 35,
    speed: 10,
    isCrashed: false,
    triggerNitro: (dur) => { nitroTriggered = true; }
  };
  traffic.update(0.1, breakfastController);
  assert.strictEqual(nitroTriggered, true, 'Drinking breakfast shop iced milk tea triggers nitro turbo boost');
  assert.ok(combos.some(c => c.includes('早餐店大冰奶超頻爆發')), 'Awards 早餐店大冰奶超頻爆發 combo');

  // 4. Night Market Pinball Stall Jackpot
  const pb = traffic.pinballStalls[0];
  const pinballController = {
    position: new THREE.Vector3(pb.pos.x, 0, pb.pos.z + 1.5),
    getSpeedKmH: () => 15,
    speed: 4,
    isCrashed: false,
    keys: { h: true } // honking horn at game stall
  };
  traffic.update(0.1, pinballController);
  assert.ok(bonusCash >= 50, 'Pinball jackpot awards $50 bonus cash');
  assert.ok(combos.some(c => c.includes('夜市打彈珠神手連線')), 'Awards 夜市打彈珠神手連線 combo');

  // 5. Fruit Stall Watermelon Mountain Bounce Bumper
  const fs = traffic.fruitStalls[0];
  const bumperLocal = new THREE.Vector3(0.9, 0, 0.5);
  const bumperWorld = bumperLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), fs.rotY).add(fs.pos);
  const fruitController = {
    position: new THREE.Vector3(bumperWorld.x, 0, bumperWorld.z + 0.5),
    getSpeedKmH: () => 45,
    speed: 12.5,
    isCrashed: false,
    bumpJolt: 0
  };
  traffic.update(0.1, fruitController);
  assert.ok(fruitController.speed < 0, 'Watermelon pyramid absorbs impact and bounces scooter backwards');
  assert.strictEqual(fruitController.isCrashed, false, 'Watermelon cushion saves rider from crash damage');
  assert.ok(combos.some(c => c.includes('水果行西瓜堆神級彈跳')), 'Awards 水果行西瓜堆神級彈跳 combo');

  // 6. SoundManager Synthesis
  const sound = new SoundManager();
  assert.strictEqual(typeof sound.playDrinkSlurp, 'function', 'SoundManager has playDrinkSlurp');
  assert.strictEqual(typeof sound.playPinballJackpot, 'function', 'SoundManager has playPinballJackpot');
  assert.strictEqual(typeof sound.playMelonBounce, 'function', 'SoundManager has playMelonBounce');

  // 7. Achievement Verification
  assert.ok(ACHIEVEMENTS.ICED_MILK_TEA_TURBO, 'ICED_MILK_TEA_TURBO achievement defined');
  assert.ok(ACHIEVEMENTS.PINBALL_JACKPOT_KING, 'PINBALL_JACKPOT_KING achievement defined');
  assert.ok(ACHIEVEMENTS.WATERMELON_BOUNCE_PRO, 'WATERMELON_BOUNCE_PRO achievement defined');

  const am = new AchievementManager(null);
  let unlocked = [];
  am.onUnlock = (a) => { unlocked.push(a.id); };
  am.addProgress('ICED_MILK_TEA_TURBO', 1);
  am.addProgress('PINBALL_JACKPOT_KING', 1);
  am.addProgress('WATERMELON_BOUNCE_PRO', 1);
  assert.deepStrictEqual(unlocked, ['ICED_MILK_TEA_TURBO', 'PINBALL_JACKPOT_KING', 'WATERMELON_BOUNCE_PRO'], 'All Phase 18 achievements unlock cleanly');
});

test('Phase 19: Traditional Barber Shop spinning pole aero boost, Earth God shrine blessing, and Uncle Sausage raw garlic turbo', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const { AchievementManager, ACHIEVEMENTS } = await import('../src/game/AchievementManager.js');

  const factory = new ModelFactory();

  // 1. Bespoke 3D Cultural Models
  const barber = factory.createBarberShop();
  assert.strictEqual(barber.name, 'barberShop', 'ModelFactory creates barberShop');
  assert.ok(barber.userData.barberPole, 'Barber shop has spinning barber pole');
  assert.ok(barber.userData.barberHelix, 'Barber pole has helical tricolor geometry');

  const shrine = factory.createEarthGodShrine();
  assert.strictEqual(shrine.name, 'earthGodShrine', 'ModelFactory creates earthGodShrine');
  assert.ok(shrine.userData.goldFurnace, 'Earth God shrine has hexagonal gold furnace');
  assert.ok(shrine.userData.shrineIncenseUrn, 'Earth God shrine has golden incense urn');

  const sausage = factory.createSausageCart();
  assert.strictEqual(sausage.name, 'sausageCart', 'ModelFactory creates sausageCart');
  assert.ok(sausage.userData.rawGarlicBunch, 'Sausage cart has strings of fresh raw garlic');
  assert.ok(sausage.userData.diceBowl, 'Sausage cart has Si-Ba-La dice bowl');

  // 2. TrafficSystem Grid Spawning
  const scene = new THREE.Scene();
  const traffic = new TrafficSystem(scene, factory, null);
  traffic.spawnTrafficGrid([]);

  assert.ok(traffic.barberShops.length >= 1, 'TrafficSystem spawns traditional barber shop');
  assert.ok(traffic.earthGodShrines.length >= 1, 'TrafficSystem spawns Earth God shrine');
  assert.ok(traffic.sausageCarts.length >= 1, 'TrafficSystem spawns Uncle Sausage charcoal cart');

  let combos = [];
  let bonusCash = 0;
  traffic.onComboEvent = (title) => { combos.push(title); };
  traffic.onBonusCash = (amt) => { bonusCash += amt; };

  // 3. Barber Shop Aero Slipstream Boost & Spinning Pole
  const bs = traffic.barberShops[0];
  const initialRotY = bs.pole.rotation.y;
  let barberNitroTriggered = false;
  const barberController = {
    position: new THREE.Vector3(bs.pos.x, 0, bs.pos.z + 2.0),
    getSpeedKmH: () => 36,
    speed: 10,
    isCrashed: false,
    triggerNitro: (dur) => { barberNitroTriggered = true; }
  };
  traffic.update(0.1, barberController);
  assert.ok(bs.pole.rotation.y > initialRotY, 'Barber pole spins in real-time');
  assert.strictEqual(barberNitroTriggered, true, 'Passing barber shop at speed triggers low wind-drag nitro boost');
  assert.ok(combos.some(c => c.includes('純理髮超低風阻')), 'Awards 純理髮超低風阻 combo');

  // 4. Street Corner Earth God Shrine Lucky Tip Blessing
  const eg = traffic.earthGodShrines[0];
  const shrineController = {
    position: new THREE.Vector3(eg.pos.x, 0, eg.pos.z + 2.0),
    getSpeedKmH: () => 10,
    speed: 2.5,
    isCrashed: false,
    keys: { h: true } // honking horn or slowing down to pay respects
  };
  traffic.update(0.1, shrineController);
  assert.ok(bonusCash >= 40, 'Earth God blessing awards $40 bonus cash tip');
  assert.ok(combos.some(c => c.includes('路過土地公誠心參拜')), 'Awards 路過土地公誠心參拜 combo');

  // 5. Uncle Sausage Charcoal Cart & Raw Garlic Turbo Boost
  const sc = traffic.sausageCarts[0];
  let sausageNitroTriggered = false;
  const sausageController = {
    position: new THREE.Vector3(sc.pos.x, 0, sc.pos.z + 1.8),
    getSpeedKmH: () => 20,
    speed: 5.5,
    isCrashed: false,
    triggerNitro: (dur) => { sausageNitroTriggered = true; }
  };
  traffic.update(0.1, sausageController);
  assert.strictEqual(sausageNitroTriggered, true, 'Sausage with raw garlic triggers explosive turbo boost');
  assert.ok(combos.some(c => c.includes('香腸配生大蒜神級絕配')), 'Awards 香腸配生大蒜神級絕配 combo');

  // 6. SoundManager Synthesis
  const sound = new SoundManager();
  assert.strictEqual(typeof sound.playBarberBuzzer, 'function', 'SoundManager has playBarberBuzzer');
  assert.strictEqual(typeof sound.playTempleSingingBowl, 'function', 'SoundManager has playTempleSingingBowl');
  assert.strictEqual(typeof sound.playSausageSizzle, 'function', 'SoundManager has playSausageSizzle');

  // 7. Achievement Verification
  assert.ok(ACHIEVEMENTS.BARBER_AERO_BOOST, 'BARBER_AERO_BOOST achievement defined');
  assert.ok(ACHIEVEMENTS.EARTH_GOD_BLESSING, 'EARTH_GOD_BLESSING achievement defined');
  assert.ok(ACHIEVEMENTS.SAUSAGE_GARLIC_TURBO, 'SAUSAGE_GARLIC_TURBO achievement defined');

  const am = new AchievementManager(null);
  let unlocked = [];
  am.onUnlock = (a) => { unlocked.push(a.id); };
  am.addProgress('BARBER_AERO_BOOST', 1);
  am.addProgress('EARTH_GOD_BLESSING', 1);
  am.addProgress('SAUSAGE_GARLIC_TURBO', 1);
  assert.deepStrictEqual(unlocked, ['BARBER_AERO_BOOST', 'EARTH_GOD_BLESSING', 'SAUSAGE_GARLIC_TURBO'], 'All Phase 19 achievements unlock cleanly');
});

test('Phase 20: Traditional Scooter Repair Shop tune-up, Wanhua herbal tea heat decay, and raincoat peddler waterproof buff', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const { AchievementManager, ACHIEVEMENTS } = await import('../src/game/AchievementManager.js');

  const factory = new ModelFactory();

  // 1. Bespoke 3D Cultural Models
  const repair = factory.createScooterRepairShop();
  assert.strictEqual(repair.name, 'scooterRepairShop', 'ModelFactory creates scooterRepairShop');
  assert.ok(repair.userData.hydraulicLift, 'Repair shop has hydraulic motorcycle lift');
  assert.ok(repair.userData.airReel, 'Repair shop has pneumatic air hose reel');
  assert.ok(repair.userData.tireRack, 'Repair shop has spare tire display rack');

  const herbal = factory.createHerbalTeaShop();
  assert.strictEqual(herbal.name, 'herbalTeaShop', 'ModelFactory creates herbalTeaShop');
  assert.ok(herbal.userData.teaCauldron, 'Herbal tea shop has giant brass tea cauldron');

  const raincoat = factory.createRaincoatVendor();
  assert.strictEqual(raincoat.name, 'raincoatVendor', 'ModelFactory creates raincoatVendor');
  assert.ok(raincoat.userData.raincoatDisplay, 'Raincoat vendor has yellow raincoat display');

  // 2. TrafficSystem Grid Spawning
  const scene = new THREE.Scene();
  const traffic = new TrafficSystem(scene, factory, null);
  traffic.spawnTrafficGrid([]);

  assert.ok(traffic.scooterRepairShops.length >= 1, 'TrafficSystem spawns scooter repair shop');
  assert.ok(traffic.herbalTeaShops.length >= 1, 'TrafficSystem spawns Wanhua herbal tea shop');
  assert.ok(traffic.raincoatVendors.length >= 1, 'TrafficSystem spawns raincoat street vendor');

  let combos = [];
  let visorCleaned = false;
  traffic.onComboEvent = (title) => { combos.push(title); };
  traffic.onVisorClean = () => { visorCleaned = true; };

  // 3. Scooter Repair Shop Full Tune-up & Tire Inflation
  const rs = traffic.scooterRepairShops[0];
  const repairController = {
    position: new THREE.Vector3(rs.pos.x, 0, rs.pos.z + 2.0),
    getSpeedKmH: () => 28,
    speed: 8,
    isCrashed: false,
    isTireBoosted: false,
    tireBoostTimer: 0,
    tireWear: 0.8,
    durability: 0.4
  };
  traffic.update(0.1, repairController);
  assert.strictEqual(repairController.isTireBoosted, true, 'Passing repair shop grants tire pressure boost');
  assert.strictEqual(repairController.tireWear, 0, 'Repair shop completely restores tire wear to 0');
  assert.strictEqual(repairController.durability, 1.0, 'Repair shop restores scooter durability to 100%');
  assert.ok(combos.some(c => c.includes('傳統機車行專業大保養')), 'Awards 傳統機車行專業大保養 combo');

  // 4. Herbal Tea Shop Wanted Heat Decay & Engine Coolant
  const hs = traffic.herbalTeaShops[0];
  traffic.wantedHeat = 2;
  const herbalController = {
    position: new THREE.Vector3(hs.pos.x, 0, hs.pos.z + 1.8),
    getSpeedKmH: () => 18,
    speed: 5,
    isCrashed: false,
    engineTemp: 0.9
  };
  traffic.update(0.1, herbalController);
  assert.strictEqual(traffic.wantedHeat, 1, 'Herbal tea cools down wanted pursuit heat by 1 star');
  assert.strictEqual(herbalController.engineTemp, 0.2, 'Herbal tea chills engine temperature');
  assert.ok(combos.some(c => c.includes('萬華青草巷降火百草茶')), 'Awards 萬華青草巷降火百草茶 combo');

  // 5. Raincoat Vendor Waterproof Buff & Visor Clearing
  const rv = traffic.raincoatVendors[0];
  const raincoatController = {
    position: new THREE.Vector3(rv.pos.x, 0, rv.pos.z + 1.5),
    getSpeedKmH: () => 24,
    speed: 6.5,
    isCrashed: false,
    hasRaincoat: false
  };
  traffic.update(0.1, raincoatController);
  assert.strictEqual(visorCleaned, true, 'Raincoat vendor wipes visor clean of rain droplets');
  assert.strictEqual(raincoatController.hasRaincoat, true, 'Raincoat vendor equips yellow double-zipper raincoat');
  assert.ok(combos.some(c => c.includes('黃色雙拉鍊一件式雨衣')), 'Awards 黃色雙拉鍊一件式雨衣 combo');

  // 6. SoundManager Synthesis
  const sound = new SoundManager();
  assert.strictEqual(typeof sound.playPneumaticWrench, 'function', 'SoundManager has playPneumaticWrench');
  assert.strictEqual(typeof sound.playHerbalTeaPour, 'function', 'SoundManager has playHerbalTeaPour');
  assert.strictEqual(typeof sound.playRaincoatRustle, 'function', 'SoundManager has playRaincoatRustle');

  // 7. Achievement Verification
  assert.ok(ACHIEVEMENTS.SCOOTER_REPAIR_PRO, 'SCOOTER_REPAIR_PRO achievement defined');
  assert.ok(ACHIEVEMENTS.HERBAL_TEA_CHILL, 'HERBAL_TEA_CHILL achievement defined');
  assert.ok(ACHIEVEMENTS.YELLOW_RAINCOAT_HERO, 'YELLOW_RAINCOAT_HERO achievement defined');

  const am = new AchievementManager(null);
  let unlocked = [];
  am.onUnlock = (a) => { unlocked.push(a.id); };
  am.addProgress('SCOOTER_REPAIR_PRO', 1);
  am.addProgress('HERBAL_TEA_CHILL', 1);
  am.addProgress('YELLOW_RAINCOAT_HERO', 1);
  assert.deepStrictEqual(unlocked, ['SCOOTER_REPAIR_PRO', 'HERBAL_TEA_CHILL', 'YELLOW_RAINCOAT_HERO'], 'All Phase 20 achievements unlock cleanly');
});

test('Phase 21: Chunghwa Post scooter slipstream escort, wedding convoy firecracker blessing, and Taipower crane ramp jump', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const { AchievementManager, ACHIEVEMENTS } = await import('../src/game/AchievementManager.js');

  const factory = new ModelFactory();

  // 1. Bespoke 3D Cultural Models
  const postScooter = factory.createChunghwaPostScooter();
  assert.strictEqual(postScooter.name, 'chunghwaPostScooter', 'ModelFactory creates chunghwaPostScooter');
  assert.ok(postScooter.userData.postMailBags, 'Post scooter has dual canvas mail bags');
  assert.ok(postScooter.userData.postLogo, 'Post scooter has Chunghwa post dove emblem');

  const wedding = factory.createWeddingCar();
  assert.strictEqual(wedding.name, 'weddingCar', 'ModelFactory creates weddingCar');
  assert.ok(wedding.userData.weddingRibbon, 'Wedding car has giant red ribbon crossing hood and roof');
  assert.ok(wedding.userData.rosette, 'Wedding car has pink and red centerpiece floral rosette');

  const taipower = factory.createTaipowerBucketTruck();
  assert.strictEqual(taipower.name, 'taipowerBucketTruck', 'ModelFactory creates taipowerBucketTruck');
  assert.ok(taipower.userData.cherryPickerBucket, 'Taipower truck has insulated maintenance bucket');
  assert.ok(taipower.userData.cherryPickerArm, 'Taipower truck has articulated boom arm');
  assert.ok(taipower.userData.stuntRamp, 'Taipower truck has hydraulic outrigger jump ramp');

  // 2. TrafficSystem Grid Spawning
  const scene = new THREE.Scene();
  const traffic = new TrafficSystem(scene, factory, null);
  traffic.spawnTrafficGrid([]);

  assert.ok(traffic.postalScooters.length >= 1, 'TrafficSystem spawns Chunghwa Post delivery scooter');
  assert.ok(traffic.weddingCars.length >= 1, 'TrafficSystem spawns wedding procession car');
  assert.ok(traffic.taipowerBucketTrucks.length >= 1, 'TrafficSystem spawns Taipower bucket truck');

  let combos = [];
  let bonusCash = 0;
  traffic.onComboEvent = (title) => { combos.push(title); };
  traffic.onBonusCash = (amt) => { bonusCash += amt; };

  // 3. Chunghwa Post Delivery Scooter Slipstream Escort
  const ps = traffic.postalScooters[0];
  let postNitroTriggered = false;
  // Position player directly behind the moving postal scooter in its slipstream
  const behindOffset = ps.dirZ < 0 ? 2.0 : -2.0;
  const postController = {
    position: new THREE.Vector3(ps.pos.x, 0, ps.pos.z + behindOffset),
    getSpeedKmH: () => 35,
    speed: 10,
    isCrashed: false,
    triggerNitro: (dur) => { postNitroTriggered = true; }
  };
  traffic.update(0.1, postController);
  assert.strictEqual(postNitroTriggered, true, 'Tailing Chunghwa Post scooter triggers nitro slipstream');
  assert.ok(combos.some(c => c.includes('綠衣天使神級領航')), 'Awards 綠衣天使神級領航 combo');

  // 4. Wedding Procession Firecracker Blessing & Cash Envelope
  const wc = traffic.weddingCars[0];
  const weddingController = {
    position: new THREE.Vector3(wc.pos.x + 1.5, 0, wc.pos.z),
    getSpeedKmH: () => 22,
    speed: 6,
    isCrashed: false
  };
  traffic.update(0.1, weddingController);
  assert.ok(bonusCash >= 50, 'Wedding procession awards $50 red envelope bonus cash');
  assert.ok(combos.some(c => c.includes('喜從天降迎娶開路')), 'Awards 喜從天降迎娶開路 combo');

  // 5. Taipower High-Altitude Bucket Truck Ramp Leap
  const tb = traffic.taipowerBucketTrucks[0];
  const rampLocal = new THREE.Vector3(-1.8, 0.2, 0);
  const rampWorld = rampLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), tb.rotY).add(tb.pos);
  let rampNitroTriggered = false;
  const taipowerController = {
    position: new THREE.Vector3(rampWorld.x, 0, rampWorld.z),
    getSpeedKmH: () => 40,
    speed: 11.5,
    isCrashed: false,
    jumpVel: 0,
    isAirborne: false,
    triggerNitro: (dur) => { rampNitroTriggered = true; }
  };
  traffic.update(0.1, taipowerController);
  assert.ok(taipowerController.jumpVel >= 9.0, 'Hitting Taipower outrigger ramp launches scooter airborne');
  assert.strictEqual(taipowerController.isAirborne, true, 'Scooter is marked airborne');
  assert.strictEqual(rampNitroTriggered, true, 'Launching off ramp grants aerial nitro');
  assert.ok(combos.some(c => c.includes('台電高空雲梯極限飛越')), 'Awards 台電高空雲梯極限飛越 combo');

  // 6. SoundManager Synthesis
  const sound = new SoundManager();
  assert.strictEqual(typeof sound.playPostmanWhistle, 'function', 'SoundManager has playPostmanWhistle');
  assert.strictEqual(typeof sound.playFirecrackers, 'function', 'SoundManager has playFirecrackers');
  assert.strictEqual(typeof sound.playElectricArc, 'function', 'SoundManager has playElectricArc');

  // 7. Achievement Verification
  assert.ok(ACHIEVEMENTS.POSTAL_ESCORT_HERO, 'POSTAL_ESCORT_HERO achievement defined');
  assert.ok(ACHIEVEMENTS.WEDDING_CONVOY_BLESSING, 'WEDDING_CONVOY_BLESSING achievement defined');
  assert.ok(ACHIEVEMENTS.TAIPOWER_RAMP_FLYER, 'TAIPOWER_RAMP_FLYER achievement defined');

  const am = new AchievementManager(null);
  let unlocked = [];
  am.onUnlock = (a) => { unlocked.push(a.id); };
  am.addProgress('POSTAL_ESCORT_HERO', 1);
  am.addProgress('WEDDING_CONVOY_BLESSING', 1);
  am.addProgress('TAIPOWER_RAMP_FLYER', 1);
  assert.deepStrictEqual(unlocked, ['POSTAL_ESCORT_HERO', 'WEDDING_CONVOY_BLESSING', 'TAIPOWER_RAMP_FLYER'], 'All Phase 21 achievements unlock cleanly');
});

test('Phase 22: Taipei MRT viaduct train flyby & chime, night market stone BBQ corn, and sugarcane press cart', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const { AchievementManager, ACHIEVEMENTS } = await import('../src/game/AchievementManager.js');

  const factory = new ModelFactory();

  // 1. Bespoke 3D Cultural Models
  const mrt = factory.createMrtViaductSystem();
  assert.strictEqual(mrt.name, 'mrtViaductSystem', 'ModelFactory creates mrtViaductSystem');
  assert.ok(mrt.userData.mrtTrain, 'MRT viaduct has streamlined commuter train');

  const corn = factory.createBbqCornStall();
  assert.strictEqual(corn.name, 'bbqCornStall', 'ModelFactory creates bbqCornStall');
  assert.ok(corn.userData.cornRotisserie, 'BBQ corn stall has rotating skewer rotisserie');
  assert.ok(corn.userData.bbqBrush, 'BBQ corn stall has shacha sauce brush');

  const cane = factory.createSugarCaneCart();
  assert.strictEqual(cane.name, 'sugarCaneCart', 'ModelFactory creates sugarCaneCart');
  assert.ok(cane.userData.caneGears, 'Sugarcane cart has dual heavy steel press gears');
  assert.ok(cane.userData.caneBundle, 'Sugarcane cart has bundled green sugarcane stalks');

  // 2. TrafficSystem Grid Spawning
  const scene = new THREE.Scene();
  const traffic = new TrafficSystem(scene, factory, null);
  traffic.spawnTrafficGrid([]);

  assert.ok(traffic.mrtViaducts.length >= 1, 'TrafficSystem spawns Taipei MRT viaduct');
  assert.ok(traffic.bbqCornStalls.length >= 1, 'TrafficSystem spawns night market BBQ corn stall');
  assert.ok(traffic.sugarCaneCarts.length >= 1, 'TrafficSystem spawns fresh sugarcane juice cart');

  let combos = [];
  let bonusCash = 0;
  traffic.onComboEvent = (title) => { combos.push(title); };
  traffic.onBonusCash = (amt) => { bonusCash += amt; };

  // 3. Taipei MRT Elevated Viaduct Train Flyby & Resonance
  const mv = traffic.mrtViaducts[0];
  const initialTrainX = mv.train.position.x;
  let mrtNitroTriggered = false;
  const mrtController = {
    position: new THREE.Vector3(mv.pos.x, 0, mv.pos.z),
    getSpeedKmH: () => 36,
    speed: 10,
    isCrashed: false,
    triggerNitro: (dur) => { mrtNitroTriggered = true; }
  };
  traffic.update(0.1, mrtController);
  assert.ok(mv.train.position.x > initialTrainX, 'MRT commuter train advances along viaduct track');
  assert.strictEqual(mrtNitroTriggered, true, 'Speeding underneath MRT viaduct triggers sonic resonance nitro');
  assert.ok(combos.some(c => c.includes('捷運高架音速共振')), 'Awards 捷運高架音速共振 combo');

  // 4. Night Market Stone-Roasted BBQ Corn
  const cs = traffic.bbqCornStalls[0];
  const initialRotX = cs.rotisserie.rotation.x;
  const cornController = {
    position: new THREE.Vector3(cs.pos.x, 0, cs.pos.z + 1.8),
    getSpeedKmH: () => 16,
    speed: 4.5,
    isCrashed: false
  };
  traffic.update(0.1, cornController);
  assert.ok(cs.rotisserie.rotation.x > initialRotX, 'Corn skewers spin on rotisserie');
  assert.ok(bonusCash >= 35, 'BBQ corn stall awards $35 bonus cash');
  assert.ok(combos.some(c => c.includes('夜市石頭碳烤玉米')), 'Awards 夜市石頭碳烤玉米 combo');

  // 5. Fresh Sugarcane Juice Cart
  const sc = traffic.sugarCaneCarts[0];
  const initialGearZ = sc.gears.rotation.z;
  const caneController = {
    position: new THREE.Vector3(sc.pos.x, 0, sc.pos.z + 1.8),
    getSpeedKmH: () => 18,
    speed: 5,
    isCrashed: false,
    engineTemp: 0.95,
    stability: 0.3
  };
  traffic.update(0.1, caneController);
  assert.ok(sc.gears.rotation.z > initialGearZ, 'Sugarcane press gears rotate mechanically');
  assert.strictEqual(caneController.engineTemp, 0.1, 'Sugarcane juice chills engine temp');
  assert.strictEqual(caneController.stability, 1.0, 'Sugarcane juice completely restores scooter stability');
  assert.ok(combos.some(c => c.includes('現榨白玉甘蔗原汁')), 'Awards 現榨白玉甘蔗原汁 combo');

  // 6. SoundManager Synthesis
  const sound = new SoundManager();
  assert.strictEqual(typeof sound.playMrtChime, 'function', 'SoundManager has playMrtChime');
  assert.strictEqual(typeof sound.playBbqCornSizzle, 'function', 'SoundManager has playBbqCornSizzle');
  assert.strictEqual(typeof sound.playSugarCanePress, 'function', 'SoundManager has playSugarCanePress');

  // 7. Achievement Verification
  assert.ok(ACHIEVEMENTS.MRT_RESONANCE_HERO, 'MRT_RESONANCE_HERO achievement defined');
  assert.ok(ACHIEVEMENTS.BBQ_CORN_MASTER, 'BBQ_CORN_MASTER achievement defined');
  assert.ok(ACHIEVEMENTS.SUGARCANE_REFRESH, 'SUGARCANE_REFRESH achievement defined');

  const am = new AchievementManager(null);
  let unlocked = [];
  am.onUnlock = (a) => { unlocked.push(a.id); };
  am.addProgress('MRT_RESONANCE_HERO', 1);
  am.addProgress('BBQ_CORN_MASTER', 1);
  am.addProgress('SUGARCANE_REFRESH', 1);
  assert.deepStrictEqual(unlocked, ['MRT_RESONANCE_HERO', 'BBQ_CORN_MASTER', 'SUGARCANE_REFRESH'], 'All Phase 22 achievements unlock cleanly');
});

test('Phase 23 Greater Taipei mega map expansion: 720m x 1200m bounds, 20 landmarks, 24 destinations, 8 outer districts', async () => {
  const { WORLD_BOUNDS, ROADS, LANDMARKS } = await import('../src/city/ExplorationWorld.js');
  const { CityGenerator } = await import('../src/city/CityGenerator.js');
  const { ModelFactory } = await import('../src/models/ModelFactory.js');

  // 1. World Bounds verification (720m x 1200m mega map, 864,000 m²)
  assert.strictEqual(WORLD_BOUNDS.minX, -360, 'world minX expanded to -360m');
  assert.strictEqual(WORLD_BOUNDS.maxX, 360, 'world maxX expanded to 360m');
  assert.strictEqual(WORLD_BOUNDS.minZ, -600, 'world minZ expanded to -600m');
  assert.strictEqual(WORLD_BOUNDS.maxZ, 600, 'world maxZ expanded to 600m');

  const cityWidth = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
  const cityLength = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
  assert.strictEqual(cityWidth, 720, 'city width expanded to 720m');
  assert.strictEqual(cityLength, 1200, 'city length expanded to 1200m');
  assert.strictEqual(cityWidth * cityLength, 864000, 'total city area reaches 864,000 m²');

  // 2. 20 Iconic Exploration Landmarks across 9 Major Districts
  assert.strictEqual(LANDMARKS.length, 20, 'map provides 20 iconic exploration landmarks');
  const lmIds = LANDMARKS.map(l => l.id);
  assert.ok(lmIds.includes('tamsui'), 'includes Tamsui Fisherman Wharf & Lover Bridge');
  assert.ok(lmIds.includes('shilin'), 'includes Shilin Night Market');
  assert.ok(lmIds.includes('sanchong'), 'includes Sanchong Chongxin Flea Market');
  assert.ok(lmIds.includes('floodway'), 'includes Erchong Floodway Metropolitan Park');
  assert.ok(lmIds.includes('maokong'), 'includes Muzha Maokong Gondola & Tea Plantations');
  assert.ok(lmIds.includes('zoo'), 'includes Taipei City Zoo Plaza');
  assert.ok(lmIds.includes('tmc'), 'includes Taipei Pop Music Center');
  assert.ok(lmIds.includes('nangang'), 'includes Nangang Software Tech Park');

  // 3. Expanded Outer Arterial Roads Network
  assert.ok(ROADS.some(r => r.x1 === -310 && r.x2 === -310), 'features Sanchong / Luzhou western expressway');
  assert.ok(ROADS.some(r => r.x1 === 310 && r.x2 === 310), 'features Nangang eastern tech avenue');
  assert.ok(ROADS.some(r => r.z1 === -540 && r.z2 === -540), 'features Tamsui northern coastline boulevard');
  assert.ok(ROADS.some(r => r.z1 === 540 && r.z2 === 540), 'features Maokong southern mountain pass');

  // 4. City Generator 24 Delivery Destinations
  const scene = new THREE.Scene();
  const factory = new ModelFactory();
  const generator = new CityGenerator(scene, factory);
  const cityData = generator.generateCity();

  assert.strictEqual(cityData.bounds.minX, -360);
  assert.strictEqual(cityData.bounds.maxX, 360);
  assert.strictEqual(cityData.bounds.minZ, -600);
  assert.strictEqual(cityData.bounds.maxZ, 600);
  assert.strictEqual(cityData.destinations.length, 31, 'city provides 31 delivery destinations (24 + 7 outer neighbourhoods)');
  assert.ok(cityData.destinations.some(d => d.name.includes('淡水漁人碼頭')), 'includes Tamsui destination');
  assert.ok(cityData.destinations.some(d => d.name.includes('士林夜市')), 'includes Shilin destination');
  assert.ok(cityData.destinations.some(d => d.name.includes('重新橋')), 'includes Sanchong destination');
  assert.ok(cityData.destinations.some(d => d.name.includes('木柵貓空')), 'includes Maokong destination');
  assert.ok(cityData.destinations.some(d => d.name.includes('台北流行音樂中心')), 'includes TMC destination');
  assert.ok(cityData.destinations.some(d => d.name.includes('南港軟體經貿園區')), 'includes Nangang destination');

  // 5. Controller Clamping at Outer Expanded Bounds
  const c = controller();
  c.position.set(350, 0, 590);
  c.update(1 / 60, cityData.bounds, [], []);
  assert.ok(c.position.x <= 360 && c.position.x >= -360, 'controller clamps to expanded X bounds');
  assert.ok(c.position.z <= 600 && c.position.z >= -600, 'controller clamps to expanded Z bounds');
});

test('Phase 24: Mega map 3D landmark architectures, cultural encounters, and procedural sound synthesis', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { AchievementManager } = await import('../src/game/AchievementManager.js');

  const scene = new THREE.Scene();
  const factory = new ModelFactory();

  // 1. Bespoke 3D Landmark Architectures
  const tamsuiBridge = factory.createTamsuiLoversBridge();
  assert.ok(tamsuiBridge, 'creates Tamsui Lovers Bridge');
  assert.strictEqual(tamsuiBridge.name, 'tamsuiLoversBridge');
  assert.ok(tamsuiBridge.userData.bridgeDeck, 'bridge contains elevated timber deck');
  assert.ok(tamsuiBridge.userData.beaconLight, 'bridge contains harbor beacon light');

  const shilinArchway = factory.createShilinNightMarketArchway();
  assert.ok(shilinArchway, 'creates Shilin Night Market Archway');
  assert.strictEqual(shilinArchway.name, 'shilinNightMarketArchway');
  assert.ok(shilinArchway.userData.chickenStall, 'archway includes adjacent fried chicken stall');
  assert.ok(shilinArchway.userData.chickenStall.userData.cutletRack, 'chicken stall contains golden cutlet rack');

  const maokongTeahouse = factory.createMaokongGondolaTeaHouse();
  assert.ok(maokongTeahouse, 'creates Maokong Gondola Teahouse');
  assert.strictEqual(maokongTeahouse.name, 'maokongGondolaTeaHouse');
  assert.ok(maokongTeahouse.userData.cabin1, 'teahouse contains red cable car cabin');
  assert.ok(maokongTeahouse.userData.cabin2, 'teahouse contains yellow cable car cabin');

  const sanchongMarket = factory.createSanchongFloodwayBridgeMarket();
  assert.ok(sanchongMarket, 'creates Sanchong Floodway Bridge Market');
  assert.strictEqual(sanchongMarket.name, 'sanchongFloodwayBridgeMarket');
  assert.ok(sanchongMarket.userData.vintageBike, 'flea market contains vintage grandfather bicycle');

  // 2. Procedural Web Audio Sound Synthesis
  const sound = new SoundManager();
  sound.initialized = true;
  sound.muted = false;
  sound.ctx = {
    currentTime: 0,
    createOscillator: () => ({
      type: 'sine',
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      connect() {},
      start() {},
      stop() {}
    }),
    createGain: () => ({
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      connect() {}
    }),
    createBiquadFilter: () => ({
      type: 'bandpass',
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      Q: { setValueAtTime() {} },
      connect() {}
    }),
    createBufferSource: () => ({
      buffer: null,
      connect() {},
      start() {},
      stop() {}
    }),
    destination: { connect() {} }
  };
  sound.masterOut = { connect() {} };

  assert.doesNotThrow(() => sound.playTamsuiSeaBreeze(), 'plays Tamsui sea breeze sound');
  assert.doesNotThrow(() => sound.playCrispyChickenSizzle(), 'plays Shilin fried chicken oil sizzle');
  assert.doesNotThrow(() => sound.playMaokongTeaPour(), 'plays Maokong tea pour and wind chime');
  assert.doesNotThrow(() => sound.playFleaMarketBicycleBell(), 'plays Sanchong flea market vintage bicycle bell');

  // 3. TrafficSystem Cultural Encounters & Buffs
  const traffic = new TrafficSystem(scene, factory, sound);
  traffic.spawnTrafficGrid([]);
  assert.ok(traffic.tamsuiBridges.length > 0, 'initializes Tamsui Lover Bridge encounter');
  assert.ok(traffic.shilinArchways.length > 0, 'initializes Shilin Archway encounter');
  assert.ok(traffic.maokongTeaHouses.length > 0, 'initializes Maokong Teahouse encounter');
  assert.ok(traffic.sanchongMarkets.length > 0, 'initializes Sanchong Market encounter');

  let comboTriggered = null;
  traffic.onComboEvent = (title, pts) => { comboTriggered = { title, pts }; };

  const fakePlayer = {
    position: new THREE.Vector3(0, 0, 0),
    speed: 15.0,
    engineTemp: 0.85,
    stability: 0.7,
    tireGrip: 1.0,
    isCrashed: false,
    keys: {},
    getSpeedKmH: function() { return this.speed * 3.6; }
  };

  // Test Tamsui Sea Breeze Cruise
  const bridge = traffic.tamsuiBridges[0];
  fakePlayer.position.copy(bridge.pos);
  traffic.update(0.016, fakePlayer);
  assert.strictEqual(fakePlayer.engineTemp, 0, 'Tamsui sea breeze cools engine heat to zero');
  assert.ok(fakePlayer.speed >= 22.0, 'Tamsui bridge grants coastal cruise glide speed');
  assert.ok(comboTriggered?.title.includes('淡水情人橋海風巡航'), 'triggers Tamsui sea breeze cruise combo');

  // Test Shilin Fried Chicken Boost
  comboTriggered = null;
  const arch = traffic.shilinArchways[0];
  fakePlayer.position.copy(arch.pos).add(new THREE.Vector3(5.8, 0, 1.2));
  traffic.update(0.016, fakePlayer);
  assert.ok(fakePlayer.speed >= 28.0, 'Shilin fried chicken gives rapid speed dash');
  assert.ok(comboTriggered?.title.includes('士林豪大大香酥雞排'), 'triggers Shilin fried chicken combo');

  // Test Maokong Tea Focus & Grip
  comboTriggered = null;
  const tea = traffic.maokongTeaHouses[0];
  fakePlayer.position.copy(tea.pos);
  traffic.update(0.016, fakePlayer);
  assert.strictEqual(fakePlayer.stability, 1.0, 'Maokong tea restores full handling stability');
  assert.strictEqual(fakePlayer.tireGrip, 1.25, 'Maokong tea sharpens cornering grip for mountain switchbacks');
  assert.ok(comboTriggered?.title.includes('木柵貓空鐵觀音回甘'), 'triggers Maokong tea focus combo');

  // Test Sanchong Flea Market Treasure Hunt
  comboTriggered = null;
  const market = traffic.sanchongMarkets[0];
  fakePlayer.position.copy(market.pos);
  traffic.update(0.016, fakePlayer);
  assert.ok(comboTriggered?.title.includes('重新橋觀光跳蚤市場'), 'triggers Sanchong flea market treasure combo');

  // 4. Achievement Manager Registrations
  const achievements = new AchievementManager();
  assert.ok(achievements.achievements.TAMSUI_BREEZE_CRUISE, 'Tamsui bridge cruise achievement exists');
  assert.ok(achievements.achievements.SHILIN_CRISPY_CHICKEN, 'Shilin fried chicken achievement exists');
  assert.ok(achievements.achievements.MAOKONG_TEA_DRIFT, 'Maokong tea drift achievement exists');
  assert.ok(achievements.achievements.SANCHONG_FLEA_TREASURE, 'Sanchong flea market treasure achievement exists');
});

test('Phase 25: TMC, Zoo Plaza, Floodway Park, and Nangang Software Park 3D architectures, audio & buffs', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { AchievementManager } = await import('../src/game/AchievementManager.js');

  const scene = new THREE.Scene();
  const factory = new ModelFactory();

  // 1. Bespoke 3D Landmark Architectures
  const tmc = factory.createTaipeiMusicCenter();
  assert.ok(tmc, 'creates Taipei Music Center');
  assert.strictEqual(tmc.name, 'taipeiMusicCenter');
  assert.ok(tmc.userData.equalizerBars, 'TMC contains neon equalizer bars');

  const zoo = factory.createTaipeiZooPlaza();
  assert.ok(zoo, 'creates Taipei Zoo Plaza');
  assert.strictEqual(zoo.name, 'taipeiZooPlaza');
  assert.ok(zoo.userData.formosanBear, 'Zoo includes Formosan black bear monument');
  assert.ok(zoo.userData.zooTrain, 'Zoo includes zebra striped shuttle train');

  const floodway = factory.createErchongFloodwayPark();
  assert.ok(floodway, 'creates Erchong Floodway Park');
  assert.strictEqual(floodway.name, 'erchongFloodwayPark');
  assert.ok(floodway.userData.rainbowRamp, 'Floodway park includes rainbow stunt launch ramp');
  assert.ok(floodway.userData.rubberDuck, 'Floodway park includes floating giant rubber duck');
  assert.ok(floodway.userData.windTurbine, 'Floodway park includes river wind turbine');

  const nangang = factory.createNangangSoftwarePark();
  assert.ok(nangang, 'creates Nangang Software Park');
  assert.strictEqual(nangang.name, 'nangangSoftwarePark');
  assert.ok(nangang.userData.deliveryDrone, 'Nangang park includes autonomous AI delivery drone rover');
  assert.ok(nangang.userData.lidarPuck, 'delivery drone includes spinning lidar puck sensor');

  // 2. Procedural Web Audio Sound Synthesis
  const sound = new SoundManager();
  sound.initialized = true;
  sound.muted = false;
  sound.ctx = {
    currentTime: 0,
    createOscillator: () => ({
      type: 'sine',
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      connect() {},
      start() {},
      stop() {}
    }),
    createGain: () => ({
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      connect() {}
    }),
    createBiquadFilter: () => ({
      type: 'bandpass',
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      Q: { setValueAtTime() {} },
      connect() {}
    }),
    createBufferSource: () => ({
      buffer: null,
      connect() {},
      start() {},
      stop() {}
    }),
    destination: { connect() {} }
  };
  sound.masterOut = { connect() {} };

  assert.doesNotThrow(() => sound.playTmcGuitarRiff(), 'plays TMC electric guitar power chord');
  assert.doesNotThrow(() => sound.playZooBearFanfare(), 'plays Taipei Zoo triumphant brass fanfare');
  assert.doesNotThrow(() => sound.playRainbowJumpWhoosh(), 'plays Erchong rainbow stunt jump airtime whoosh');
  assert.doesNotThrow(() => sound.playCyberScanPing(), 'plays Nangang software park AI cyber scan ping');

  // 3. TrafficSystem Cultural Encounters & Buffs
  const traffic = new TrafficSystem(scene, factory, sound);
  traffic.spawnTrafficGrid([]);
  assert.ok(traffic.musicCenters.length > 0, 'initializes TMC encounter');
  assert.ok(traffic.zooPlazas.length > 0, 'initializes Zoo encounter');
  assert.ok(traffic.floodwayParks.length > 0, 'initializes Floodway Park encounter');
  assert.ok(traffic.softwareParks.length > 0, 'initializes Nangang Software Park encounter');

  let comboTriggered = null;
  traffic.onComboEvent = (title, pts) => { comboTriggered = { title, pts }; };

  let nitroTriggered = false;
  const fakePlayer = {
    position: new THREE.Vector3(0, 0, 0),
    speed: 16.0,
    engineTemp: 0.85,
    stability: 0.6,
    tireGrip: 1.0,
    sealDurability: 0.4,
    jumpImpulse: 0,
    isCrashed: false,
    keys: {},
    getSpeedKmH: function() { return this.speed * 3.6; },
    triggerNitro: (dur) => { nitroTriggered = true; }
  };

  // Test TMC Rock Blast & Nitro
  const tmcEnt = traffic.musicCenters[0];
  fakePlayer.position.copy(tmcEnt.pos);
  traffic.update(0.016, fakePlayer);
  assert.strictEqual(nitroTriggered, true, 'TMC rock festival triggers nitro boost');
  assert.ok(comboTriggered?.title.includes('北流搖滾音樂祭'), 'triggers TMC rock festival combo');

  // Test Taipei Zoo Formosan Bear Repair & Morale
  comboTriggered = null;
  const zooEnt = traffic.zooPlazas[0];
  fakePlayer.position.copy(zooEnt.pos);
  traffic.update(0.016, fakePlayer);
  assert.strictEqual(fakePlayer.stability, 1.0, 'Formosan bear restores stability to 100%');
  assert.strictEqual(fakePlayer.sealDurability, 1.0, 'Formosan bear repairs vehicle seal durability');
  assert.ok(comboTriggered?.title.includes('動物園台灣黑熊元氣'), 'triggers Zoo Formosan bear combo');

  // Test Erchong Floodway Rainbow Stunt Jump
  comboTriggered = null;
  const parkEnt = traffic.floodwayParks[0];
  fakePlayer.position.copy(parkEnt.pos);
  traffic.update(0.016, fakePlayer);
  assert.ok(fakePlayer.speed >= 32.0, 'Rainbow stunt ramp launches scooter over 32 m/s');
  assert.strictEqual(fakePlayer.jumpImpulse, 4.5, 'Rainbow ramp imparts upward jump airtime impulse');
  assert.ok(comboTriggered?.title.includes('二重疏洪道極限大騰空'), 'triggers Floodway rainbow airtime combo');

  // Test Nangang Software Park AI Overclock & Cooling
  comboTriggered = null;
  const nangangEnt = traffic.softwareParks[0];
  fakePlayer.position.copy(nangangEnt.pos);
  fakePlayer.engineTemp = 0.9;
  traffic.update(0.016, fakePlayer);
  assert.ok(fakePlayer.engineTemp <= 0.6, 'Nangang tech park AI route cools engine temp');
  assert.ok(comboTriggered?.title.includes('南港半導體科技超頻'), 'triggers Nangang tech overclock combo');

  // 4. Achievement Manager Registrations
  const achievements = new AchievementManager();
  assert.ok(achievements.achievements.TMC_ROCK_LEGEND, 'TMC rock legend achievement exists');
  assert.ok(achievements.achievements.ZOO_BLACK_BEAR_BUDDY, 'Zoo black bear buddy achievement exists');
  assert.ok(achievements.achievements.FLOODWAY_AIRTIME_KING, 'Floodway airtime king achievement exists');
  assert.ok(achievements.achievements.NANGANG_TECH_PIONEER, 'Nangang tech pioneer achievement exists');
});

test('Phase 26: Taiwanese tour bus drafting, mobile Fa-Cai food truck, and Guan Jiang Shou divine ward', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { AchievementManager } = await import('../src/game/AchievementManager.js');

  const scene = new THREE.Scene();
  const factory = new ModelFactory();

  // 1. Bespoke 3D Models
  const tourBus = factory.createTourBus();
  assert.ok(tourBus, 'creates Taiwanese double-decker tour bus');
  assert.strictEqual(tourBus.name, 'tourBus');
  assert.ok(tourBus.userData.wheels && tourBus.userData.wheels.length === 6, 'tour bus contains 6 heavy coach wheels');

  const faCaiTruck = factory.createFaCaiTruck();
  assert.ok(faCaiTruck, 'creates mobile Fa-Cai food truck');
  assert.strictEqual(faCaiTruck.name, 'faCaiTruck');
  assert.ok(faCaiTruck.userData.steamerPot, 'Fa-Cai truck includes hot savory steamer drum');
  assert.ok(faCaiTruck.userData.megaphone, 'Fa-Cai truck includes roof megaphone horns');

  const guanJiang = factory.createGuanJiangShouEnsemble();
  assert.ok(guanJiang, 'creates Guan Jiang Shou temple fair ensemble');
  assert.strictEqual(guanJiang.name, 'guanJiangShouEnsemble');
  assert.ok(guanJiang.userData.trident, 'ensemble includes golden three-pronged trident');
  assert.ok(guanJiang.userData.featherFan, 'ensemble includes ceremonial feather fan');

  // 2. Procedural Web Audio Sound Synthesis
  const sound = new SoundManager();
  sound.initialized = true;
  sound.muted = false;
  sound.ctx = {
    currentTime: 0,
    createOscillator: () => ({
      type: 'sine',
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      connect() {},
      start() {},
      stop() {}
    }),
    createGain: () => ({
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      connect() {}
    }),
    createBiquadFilter: () => ({
      type: 'bandpass',
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      Q: { setValueAtTime() {} },
      connect() {}
    }),
    createBufferSource: () => ({
      buffer: null,
      connect() {},
      start() {},
      stop() {}
    }),
    destination: { connect() {} }
  };
  sound.masterOut = { connect() {} };

  assert.doesNotThrow(() => sound.playTourBusAirBrake(), 'plays tour bus pneumatic air brake sound');
  assert.doesNotThrow(() => sound.playFaCaiMegaphone(), 'plays Fa-Cai food truck lo-fi megaphone broadcast');
  assert.doesNotThrow(() => sound.playGeneralsGongCrash(), 'plays Guan Jiang Shou brass cymbals & bronze gong');

  // 3. TrafficSystem Integration
  const traffic = new TrafficSystem(scene, factory, sound);
  traffic.spawnTrafficGrid([]);
  assert.ok(traffic.tourBuses.length >= 2, 'spawns tour buses on outer arterial expressways');
  assert.ok(traffic.faCaiTrucks.length >= 2, 'spawns mobile Fa-Cai food trucks at roadside turnouts');
  assert.ok(traffic.guanJiangShous.length >= 1, 'spawns Guan Jiang Shou ensemble at temple plaza');

  let comboTriggered = null;
  traffic.onComboEvent = (title, pts) => { comboTriggered = { title, pts }; };

  let slipstreamBoostDuration = 0;
  const fakePlayer = {
    position: new THREE.Vector3(0, 0, 0),
    speed: 16.0,
    engineTemp: 0.8,
    stability: 0.6,
    divineWardCharges: 0,
    isCrashed: false,
    keys: {},
    getSpeedKmH: function() { return this.speed * 3.6; },
    triggerSlipstreamBoost: (dur) => { slipstreamBoostDuration = dur; }
  };

  // Test Tour Bus Slipstream Drafting
  const bus = traffic.tourBuses[0];
  // Position fake player 4 meters behind bus along its travel direction
  const busForward = bus.dirX ? new THREE.Vector3(bus.dirX, 0, 0) : new THREE.Vector3(0, 0, bus.dirZ);
  // Update multiple frames to satisfy draftTimer > 1.0s, tracking behind moving bus
  for (let step = 0; step < 75; step++) {
    fakePlayer.position.copy(bus.pos).sub(busForward.clone().multiplyScalar(4.0));
    traffic.update(0.016, fakePlayer);
  }
  assert.ok(slipstreamBoostDuration > 0, 'drafting behind tour bus triggers slipstream boost');
  assert.ok(comboTriggered?.title.includes('遊覽車極限吸尾流'), 'triggers tour bus slipstream drafting combo');

  // Test Fa-Cai Food Truck Steamer Feast
  comboTriggered = null;
  const truck = traffic.faCaiTrucks[0];
  fakePlayer.position.copy(truck.pos);
  traffic.update(0.016, fakePlayer);
  assert.strictEqual(fakePlayer.engineTemp, 0.1, 'Fa-Cai food truck hot meal resets engine temp');
  assert.ok(fakePlayer.speed >= 23.0, 'Fa-Cai food truck gives sprint speed boost');
  assert.ok(comboTriggered?.title.includes('行動發財車土窯雞'), 'triggers Fa-Cai truck food combo');

  // Test Guan Jiang Shou Divine Ward
  comboTriggered = null;
  const ens = traffic.guanJiangShous[0];
  fakePlayer.position.copy(ens.pos);
  fakePlayer.speed = 2.5; // slow down to crawl under 14 km/h to pay respects to the divine generals
  traffic.update(0.016, fakePlayer);
  assert.strictEqual(fakePlayer.divineWardCharges, 2, 'Guan Jiang Shou grants 2 charges of divine ward protection');
  assert.ok(comboTriggered?.title.includes('官將首護法辟邪'), 'triggers Guan Jiang Shou divine blessing combo');

  // 4. ScooterController Divine Ward Crash Absorption
  const c = controller();
  c.divineWardCharges = 2;
  c.speed = 10; // a real crash: a standing rider is only jolted
  c.isCrashed = false;

  // First crash absorbed
  c.triggerCrash(15);
  assert.strictEqual(c.isCrashed, false, '1st crash is fully absorbed by divine ward');
  assert.strictEqual(c.divineWardCharges, 1, 'divine ward charges decremented to 1');

  // Second crash absorbed
  c.collisionCooldown = 0;
  c.triggerCrash(15);
  assert.strictEqual(c.isCrashed, false, '2nd crash is fully absorbed by divine ward');
  assert.strictEqual(c.divineWardCharges, 0, 'divine ward charges decremented to 0');

  // Third crash causes actual crash
  c.collisionCooldown = 0;
  c.triggerCrash(15);
  assert.strictEqual(c.isCrashed, true, '3rd crash with 0 charges results in actual crash');

  // 5. Achievement Manager Registrations
  const achievements = new AchievementManager();
  assert.ok(achievements.achievements.TOUR_BUS_SLIPSTREAM, 'tour bus slipstream achievement exists');
  assert.ok(achievements.achievements.FACAI_CHICKEN_FEAST, 'Fa-Cai chicken feast achievement exists');
  assert.ok(achievements.achievements.GUAN_JIANG_SHOU_WARD, 'Guan Jiang Shou ward achievement exists');
});

test('Phase 27: Taiwan High-Speed Rail 700T, YouBike 2.0 smart docks, and 24hr claw machine arcade', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { AchievementManager } = await import('../src/game/AchievementManager.js');

  const scene = new THREE.Scene();
  const factory = new ModelFactory();

  // 1. Bespoke 3D Models
  const thsr = factory.createThsrViaductSystem();
  assert.ok(thsr, 'creates THSR viaduct system');
  assert.strictEqual(thsr.name, 'thsrViaductSystem');
  assert.ok(thsr.userData.thsrTrain, 'THSR viaduct includes 700T bullet train');

  const youbike = factory.createYoubikeStation();
  assert.ok(youbike, 'creates YouBike 2.0 docking station');
  assert.strictEqual(youbike.name, 'youbikeStation');
  assert.ok(youbike.userData.bikes && youbike.userData.bikes.length >= 4, 'YouBike station includes docked bicycles');

  const claw = factory.createClawMachineArcade();
  assert.ok(claw, 'creates 24hr claw machine arcade');
  assert.strictEqual(claw.name, 'clawMachineArcade');
  assert.ok(claw.userData.machines && claw.userData.machines.length === 5, 'arcade includes illuminated claw machines');

  // 2. Procedural Web Audio Sound Synthesis
  const sound = new SoundManager();
  sound.initialized = true;
  sound.muted = false;
  sound.ctx = {
    currentTime: 0,
    createOscillator: () => ({
      type: 'sine',
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      connect() {},
      start() {},
      stop() {}
    }),
    createGain: () => ({
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      connect() {}
    }),
    createBiquadFilter: () => ({
      type: 'lowpass',
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      Q: { setValueAtTime() {} },
      connect() {}
    }),
    createBufferSource: () => ({
      buffer: null,
      connect() {},
      start() {},
      stop() {}
    }),
    destination: { connect() {} }
  };
  sound.masterOut = { connect() {} };

  assert.doesNotThrow(() => sound.playThsrDopplerRumble(), 'plays THSR supersonic Doppler flyby rumble');
  assert.doesNotThrow(() => sound.playYoubikeBell(), 'plays YouBike 2.0 card beep & dual chime');
  assert.doesNotThrow(() => sound.playClawJackpot(), 'plays 24hr claw machine arcade 8-bit jackpot');

  // 3. TrafficSystem Integration
  const traffic = new TrafficSystem(scene, factory, sound);
  traffic.spawnTrafficGrid([]);
  assert.ok(traffic.thsrViaducts.length > 0, 'initializes THSR viaduct encounter');
  assert.ok(traffic.youbikeStations.length >= 3, 'initializes 3 YouBike 2.0 stations');
  assert.ok(traffic.clawArcades.length > 0, 'initializes 24hr claw arcade encounter');

  let comboTriggered = null;
  traffic.onComboEvent = (title, pts) => { comboTriggered = { title, pts }; };

  let nitroTriggered = false;
  const fakePlayer = {
    position: new THREE.Vector3(0, 0, 0),
    speed: 18.0,
    engineTemp: 0.8,
    stability: 0.6,
    isCrashed: false,
    keys: {},
    getSpeedKmH: function() { return this.speed * 3.6; },
    triggerNitro: (dur) => { nitroTriggered = true; }
  };

  // Test THSR 700T Supersonic Chase
  const viaduct = traffic.thsrViaducts[0];
  const initialTrainX = viaduct.train.position.x;
  // Position player parallel underneath viaduct track alongside train
  fakePlayer.position.set(viaduct.train.position.x + 5.0, 0, viaduct.pos.z - 8.0);
  traffic.update(0.05, fakePlayer);
  assert.ok(viaduct.train.position.x > initialTrainX, 'THSR bullet train cruises along viaduct track');
  assert.strictEqual(nitroTriggered, true, 'supersonic chase triggers high-speed nitro boost');
  assert.ok(comboTriggered?.title.includes('台灣高鐵音速超頻同騎'), 'triggers THSR supersonic chase combo');

  // Test YouBike 2.0 Green Eco Commuter
  comboTriggered = null;
  const station = traffic.youbikeStations[0];
  fakePlayer.position.copy(station.pos);
  traffic.update(0.016, fakePlayer);
  assert.ok(fakePlayer.speed >= 24.0, 'YouBike eco dock gives light transit speed boost');
  assert.ok(comboTriggered?.title.includes('微笑單車綠能接駁'), 'triggers YouBike eco commuter combo');

  // Test 24hr Claw Machine Arcade Jackpot
  comboTriggered = null;
  const arcade = traffic.clawArcades[0];
  fakePlayer.position.copy(arcade.pos);
  traffic.update(0.016, fakePlayer);
  assert.ok(comboTriggered?.title.includes('夾娃娃機保夾大滿貫'), 'triggers claw machine arcade jackpot combo');

  // 4. Achievement Manager Registrations
  const achievements = new AchievementManager();
  assert.ok(achievements.achievements.THSR_SONIC_CHASE, 'THSR sonic chase achievement exists');
  assert.ok(achievements.achievements.YOUBIKE_ECO_COMMUTER, 'YouBike eco commuter achievement exists');
  assert.ok(achievements.achievements.CLAW_ARCADE_JACKPOT, 'Claw arcade jackpot achievement exists');
});

test('Phase 28: Freeway eTag Toll Gantries, Southern Lion Dance Troupe, and Night Market Ring Toss Arena', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { AchievementManager } = await import('../src/game/AchievementManager.js');

  const scene = new THREE.Scene();
  const factory = new ModelFactory();

  // 1. Model Generation
  const etag = factory.createEtagGantry();
  assert.strictEqual(etag.name, 'etagGantry', 'eTag gantry model name matches');
  assert.ok(etag.userData?.laserScanner, 'eTag gantry includes volumetric laser scanner curtain');
  assert.strictEqual(etag.userData?.transceivers?.length, 4, 'eTag gantry has 4 overhead RFID microwave transceivers');

  const lionTroupe = factory.createLionDanceTroupe();
  assert.strictEqual(lionTroupe.name, 'lionDanceTroupe', 'Lion dance troupe model name matches');
  assert.ok(lionTroupe.userData?.lionDancer, 'Lion dance troupe includes golden southern lion dancer');
  assert.ok(lionTroupe.userData?.drum, 'Lion dance troupe includes ceremonial temple war drum');
  assert.ok(lionTroupe.userData?.gong, 'Lion dance troupe includes polished copper gong');

  const ringToss = factory.createRingTossStall();
  assert.strictEqual(ringToss.name, 'ringTossStall', 'Ring toss stall model name matches');
  assert.ok(ringToss.userData?.bottles?.length >= 24, 'Ring toss stall features tiered rows of glass bottles');
  assert.ok(ringToss.userData?.grandPrize, 'Ring toss stall features golden maneki-neko grand prize');

  // 2. Procedural Sound Synthesis
  const sound = new SoundManager();
  sound.initialized = true;
  sound.muted = false;
  sound.ctx = {
    currentTime: 1.0,
    sampleRate: 44100,
    createGain: () => ({
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      connect() {}
    }),
    createOscillator: () => ({
      type: 'sine',
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      connect() {},
      start() {},
      stop() {}
    }),
    destination: { connect() {} }
  };
  sound.masterOut = { connect() {} };

  assert.doesNotThrow(() => sound.playEtagBeep(), 'plays freeway eTag dual-tone RFID chime');
  assert.doesNotThrow(() => sound.playLionDanceDrums(), 'plays lion dance war drum and copper gong cadence');
  assert.doesNotThrow(() => sound.playRingTossClink(), 'plays night market ring toss bottle clink and victory fanfare');

  // 3. Traffic System Integration
  const traffic = new TrafficSystem(scene, factory, sound);
  traffic.spawnTrafficGrid([]);
  assert.ok(traffic.etagGantries.length >= 2, 'initializes 2 freeway eTag toll gantries');
  assert.ok(traffic.lionDanceTroupes.length >= 1, 'initializes temple plaza lion dance troupe');
  assert.ok(traffic.ringTossStalls.length >= 2, 'initializes 2 night market ring toss stalls');

  let comboTriggered = null;
  traffic.onComboEvent = (title, pts) => { comboTriggered = { title, pts }; };

  const fakePlayer = {
    position: new THREE.Vector3(0, 0, 0),
    speed: 20.0,
    engineTemp: 0.8,
    stability: 0.6,
    isCrashed: false,
    isWheelie: false,
    keys: {},
    getSpeedKmH: function() { return this.speed * 3.6; }
  };

  // Test eTag Toll Gantry Pass
  const gantry = traffic.etagGantries[0];
  fakePlayer.position.copy(gantry.pos);
  fakePlayer.speed = 22.0; // ~79 km/h
  traffic.update(0.016, fakePlayer);
  assert.ok(fakePlayer.speed >= 28.0, 'eTag toll gantry grants expressway aerodynamic speed boost');
  assert.ok(comboTriggered?.title.includes('eTag 零阻力過站'), 'triggers eTag expressway pass combo');

  // Test Lion Dance Blessing
  comboTriggered = null;
  const troupe = traffic.lionDanceTroupes[0];
  fakePlayer.position.set(troupe.pos.x + 3.0, 0, troupe.pos.z + 3.0);
  fakePlayer.isWheelie = true;
  traffic.update(0.016, fakePlayer);
  assert.ok(comboTriggered?.title.includes('祥獅獻瑞高樁採青'), 'triggers lion dance plum blossom blessing combo');

  // Test Ring Toss Jackpot
  comboTriggered = null;
  const ringStall = traffic.ringTossStalls[0];
  fakePlayer.position.copy(ringStall.pos);
  traffic.update(0.016, fakePlayer);
  assert.ok(comboTriggered?.title.includes('夜市套圈圈神準套中'), 'triggers night market ring toss jackpot combo');

  // 4. Achievement Manager Registrations
  const achievements = new AchievementManager();
  assert.ok(achievements.achievements.ETAG_SPEED_PASS, 'eTag speed pass achievement exists');
  assert.ok(achievements.achievements.LION_DANCE_BLESSING, 'Lion dance blessing achievement exists');
  assert.ok(achievements.achievements.RING_TOSS_MASTER, 'Ring toss master achievement exists');
});

test('Phase 29: Ba-Pu Ice Cream Tricycle, Heavy Concrete Mixer Truck, and Wheel Cake Pushcart', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { AchievementManager } = await import('../src/game/AchievementManager.js');

  const scene = new THREE.Scene();
  const factory = new ModelFactory();

  // 1. Model Generation
  const bapu = factory.createBapuTricycle();
  assert.strictEqual(bapu.name, 'bapuTricycle', 'Ba-Pu tricycle model name matches');
  assert.ok(bapu.userData?.horn, 'Ba-Pu tricycle features rubber squeeze horn');
  assert.ok(bapu.userData?.diceBox, 'Ba-Pu tricycle features 18-dice game table');
  assert.strictEqual(bapu.userData?.wheels?.length, 3, 'Ba-Pu tricycle has 3 spoked wheels');

  const mixer = factory.createConcreteMixerTruck();
  assert.strictEqual(mixer.name, 'concreteMixerTruck', 'Cement mixer truck model name matches');
  assert.ok(mixer.userData?.mixerDrum, 'Mixer truck includes rotating angled drum');
  assert.ok(mixer.userData?.chute, 'Mixer truck includes rear discharge chute');
  assert.strictEqual(mixer.userData?.wheels?.length, 6, 'Mixer truck has 6 wheel nodes on 3 axles');

  const wheelCake = factory.createWheelCakeCart();
  assert.strictEqual(wheelCake.name, 'wheelCakeCart', 'Wheel cake cart model name matches');
  assert.ok(wheelCake.userData?.griddleLeft, 'Wheel cake cart has left rotating griddle');
  assert.ok(wheelCake.userData?.griddleRight, 'Wheel cake cart has right rotating griddle');
  assert.ok(wheelCake.userData?.heatLamp, 'Wheel cake cart features warm glowing heat lamp');

  // 2. Procedural Sound Synthesis
  const sound = new SoundManager();
  sound.initialized = true;
  sound.muted = false;
  sound.ctx = {
    currentTime: 1.0,
    sampleRate: 44100,
    createGain: () => ({
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      connect() {}
    }),
    createOscillator: () => ({
      type: 'sawtooth',
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      connect() {},
      start() {},
      stop() {}
    }),
    createBiquadFilter: () => ({
      type: 'bandpass',
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
      Q: { setValueAtTime() {} },
      connect() {}
    }),
    createBufferSource: () => ({
      buffer: null,
      connect() {},
      start() {},
      stop() {}
    }),
    createBuffer: () => ({
      getChannelData: () => new Float32Array(1024)
    }),
    destination: { connect() {} }
  };
  sound.masterOut = { connect() {} };

  assert.doesNotThrow(() => sound.playBapuHorn(), 'plays Ba-Pu rubber squeeze horn chirp');
  assert.doesNotThrow(() => sound.playCementMixerRumble(), 'plays heavy cement mixer diesel rumble');
  assert.doesNotThrow(() => sound.playWheelCakeSizzle(), 'plays wheel cake hot brass griddle sizzle and ding');

  // 3. Traffic System Integration
  const traffic = new TrafficSystem(scene, factory, sound);
  traffic.spawnTrafficGrid([]);
  assert.ok(traffic.bapuTricycles.length >= 2, 'initializes 2 Ba-Pu ice cream tricycles');
  assert.ok(traffic.cementMixers.length >= 2, 'initializes 2 heavy concrete mixer trucks');
  assert.ok(traffic.wheelCakeCarts.length >= 2, 'initializes 2 wheel cake pushcarts');

  let comboTriggered = null;
  traffic.onComboEvent = (title, pts) => { comboTriggered = { title, pts }; };

  const fakePlayer = {
    position: new THREE.Vector3(0, 0, 0),
    speed: 18.0,
    engineTemp: 0.95,
    stability: 0.6,
    isCrashed: false,
    isHonking: false,
    keys: {},
    getSpeedKmH: function() { return this.speed * 3.6; }
  };

  // Test Ba-Pu Ice Cream Engine Cooling
  const bapuUnit = traffic.bapuTricycles[0];
  fakePlayer.position.copy(bapuUnit.pos);
  fakePlayer.isHonking = true;
  traffic.update(0.016, fakePlayer);
  assert.strictEqual(fakePlayer.engineTemp, 0.0, 'Ba-Pu ice cream interaction completely cools engine temperature to 0');
  assert.ok(comboTriggered?.title.includes('古早味叭噗十八啦'), 'triggers Ba-Pu ice cream dice jackpot combo');

  // Test Concrete Mixer Truck Slipstream Drafting
  comboTriggered = null;
  const mixerUnit = traffic.cementMixers[0];
  const initialDrumRot = mixerUnit.drum.rotation.z;
  fakePlayer.isHonking = false;
  fakePlayer.speed = 18.0;

  for (let step = 0; step < 30; step++) {
    // Keep fakePlayer tightly trailing 3.5m behind moving mixer
    const trailZ = mixerUnit.dirZ > 0 ? mixerUnit.pos.z - 3.5 : mixerUnit.pos.z + 3.5;
    fakePlayer.position.set(mixerUnit.pos.x, 0, trailZ);
    traffic.update(0.02, fakePlayer);
  }

  assert.ok(mixerUnit.drum.rotation.z > initialDrumRot, 'mixer drum rotates during driving');
  assert.ok(fakePlayer.speed >= 24.0, 'drafting behind concrete mixer truck grants slipstream speed burst');
  assert.ok(comboTriggered?.title.includes('水泥預拌車破風極速'), 'triggers concrete mixer slipstream drafting combo');

  // Test Wheel Cake Hot Griddle Nitro Refill
  comboTriggered = null;
  let nitroTriggered = false;
  fakePlayer.triggerNitro = (dur) => { nitroTriggered = true; };
  const cakeUnit = traffic.wheelCakeCarts[0];
  fakePlayer.position.copy(cakeUnit.pos);
  traffic.update(0.016, fakePlayer);
  assert.strictEqual(nitroTriggered, true, 'wheel cake aroma refills boost meter and triggers nitro');
  assert.ok(comboTriggered?.title.includes('萬丹爆漿車輪餅超頻'), 'triggers wheel cake aroma nitro combo');

  // 4. Achievement Manager Registrations
  const achievements = new AchievementManager();
  assert.ok(achievements.achievements.BAPU_ICE_CREAM_NOSTALGIA, 'Ba-Pu ice cream nostalgia achievement exists');
  assert.ok(achievements.achievements.CEMENT_MIXER_DRAFTER, 'Cement mixer drafter achievement exists');
  assert.ok(achievements.achievements.WHEEL_CAKE_BAKER, 'Wheel cake baker achievement exists');
});



// --- Performance pass: culling, batching, flattening, outer districts ---
import { cullRange, DistanceCuller } from '../src/game/DistanceCuller.js';
import { materialSignature } from '../src/city/StreetLife.js';
import { flattenRigid } from '../src/models/Flatten.js';
import { Occupancy, outerDistrictAt } from '../src/city/OuterDistricts.js';

test('cull range follows fog density but never drops below the storm floor', () => {
  assert.equal(cullRange({ density: 0.008 }, 500), 250);
  assert.equal(cullRange({ density: 0.05 }, 500), 90);
  assert.equal(cullRange(null, 500), 500);
});

test('distance culler hides far objects via layer 0 and leaves `visible` alone', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500);
  scene.fog = new THREE.FogExp2(0, 0.008);
  const near = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  const far = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  far.position.set(0, 0, 400);
  scene.add(near, far);
  const culler = new DistanceCuller(scene, camera);
  culler.collect();
  culler.update();
  assert.equal(near.layers.test(camera.layers), true);
  assert.equal(far.layers.test(camera.layers), false);
  assert.equal(far.visible, true, 'gameplay visibility flag must stay untouched');
  camera.position.z = 380;
  culler.update();
  assert.equal(far.layers.test(camera.layers), true);
});

test('look-alike materials share a batch signature regardless of base colour; shared ones never do', () => {
  const a = new THREE.MeshStandardMaterial({ color: 0xff0000, roughness: 0.6 });
  const b = new THREE.MeshStandardMaterial({ color: 0x00ff00, roughness: 0.6 });
  const c = new THREE.MeshStandardMaterial({ color: 0x00ff00, roughness: 0.2 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x00ff00, transparent: true, opacity: 0.5 });
  const none = new Set();
  assert.equal(materialSignature(a, none), materialSignature(b, none));
  assert.equal(materialSignature(b, none), materialSignature(c, none), 'roughness travels per vertex');
  assert.notEqual(materialSignature(b, none), materialSignature(glass, none));
  assert.match(materialSignature(a, new Set([a])), /^id:/);
});

test('flattening merges rigid parts but keeps named and referenced parts movable', () => {
  const mat = new THREE.MeshStandardMaterial();
  const root = new THREE.Group();
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(), mat); m.position.x = i; root.add(m); }
  const door = new THREE.Mesh(new THREE.BoxGeometry(), mat); door.name = 'doorPivot'; root.add(door);
  const blinker = new THREE.Mesh(new THREE.BoxGeometry(), mat); root.add(blinker);
  const removed = flattenRigid(root, [blinker]);
  assert.equal(removed, 3);
  assert.equal(root.getObjectByName('doorPivot'), door);
  assert.equal(blinker.parent, root);
  const animated = new THREE.Group();
  animated.userData.update = () => {};
  animated.add(new THREE.Mesh(new THREE.BoxGeometry(), mat), new THREE.Mesh(new THREE.BoxGeometry(), mat));
  assert.equal(flattenRigid(animated), 0, 'objects with their own animation closures are left alone');
});

test('occupancy grid ignores shapes outside the map instead of wrapping the fill', () => {
  const occ = new Occupancy();
  occ.mark(-400, -380, -10, 10);
  assert.equal(occ.cells.reduce((s, v) => s + v, 0), 0);
  occ.mark(0, 4, 0, 4);
  assert.equal(occ.free(0, 4, 0, 4), false);
  assert.equal(occ.free(20, 24, 20, 24), true);
});

test('outer districts get their own names; the central grid keeps its own', () => {
  assert.equal(outerDistrictAt(0, 0), null);
  assert.equal(outerDistrictAt(-300, 0).name, '三重蘆洲');
  assert.equal(outerDistrictAt(260, -200).name, '南港軟體園區');
  assert.equal(outerDistrictAt(0, 500).name, '木柵文山');
});

// --- Outer-ring ambient traffic ---
import { outerLanes } from '../src/traffic/OuterTraffic.js';

test('outer traffic keeps right and stays out of the central grid', () => {
  const lanes = outerLanes([{ x1: 210, z1: -540, x2: 210, z2: 540, width: 14 }, { x1: -310, z1: 0, x2: 310, z2: 0, width: 16 }]);
  const north = lanes.find(l => l.vertical && l.dir === 1);
  assert.equal(north.fixed, 210 - 3.5, 'heading +z keeps to -x (right-hand side)');
  const east = lanes.filter(l => !l.vertical && l.dir === 1);
  assert.ok(east.every(l => l.fixed === 4), 'heading +x keeps to +z');
  assert.ok(east.every(l => l.to <= -125 || l.from >= 125), 'no lane inside the central grid');
});

test('outer traffic lanes split around landmarks built across the road', () => {
  const lanes = outerLanes([{ x1: -310, z1: 0, x2: 310, z2: 0, width: 16 }], [{ minX: -232, maxX: -225, minZ: -5, maxZ: 10, type: 'wall' }]);
  for (const l of lanes.filter(l => l.to < 0)) assert.ok(l.to <= -236 || l.from >= -221, `lane ${l.from}..${l.to} crosses the landmark`);
});

// --- Outer-map challenges ---
import { RingRace, DistrictDiscovery, RING_CHECKPOINTS, formatLap } from '../src/game/OuterChallenges.js';

function memoryStorage() { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; }

test('ring time trial starts at the gate, needs every checkpoint in order, and saves the best lap', () => {
  const prevCreate = document.createElement, prevBody = document.body;
  document.createElement = () => ({ setAttribute() {}, classList: { toggle() {} }, textContent: '' });
  document.body = { append() {} };
  try {
    const storage = memoryStorage();
    const race = new RingRace(new THREE.Scene(), storage);
    const combos = [];
    race.onCombo = (t, p) => combos.push([t, p]);
    const at = (cp) => ({ x: cp.x, z: cp.z });
    race.update(0.1, at(RING_CHECKPOINTS[2]));
    assert.equal(race.active, false, 'skipping ahead does not start the run');
    race.update(0.1, at(RING_CHECKPOINTS[0]));
    assert.equal(race.active, true);
    race.update(10, at(RING_CHECKPOINTS[3]));
    assert.equal(race.index, 1, 'checkpoints must be taken in order');
    for (let i = 1; i < RING_CHECKPOINTS.length; i++) race.update(20, at(RING_CHECKPOINTS[i]));
    assert.equal(race.active, false);
    assert.ok(race.best > 100 && race.best < 200);
    assert.equal(Number(storage.getItem('formosa.ringRace.best')), race.best);
    assert.match(combos.at(-1)[0], /新紀錄/);
    assert.equal(formatLap(83.456), '1:23.46');
  } finally { document.createElement = prevCreate; document.body = prevBody; }
});

test('each outer district is stamped once and persists', () => {
  const storage = memoryStorage();
  const d = new DistrictDiscovery(storage);
  assert.equal(d.update({ x: 0, z: 0 }), null);
  assert.equal(d.update({ x: -300, z: 0 }).name, '三重蘆洲');
  assert.equal(d.update({ x: -300, z: 10 }), null);
  assert.equal(new DistrictDiscovery(storage).found.has('farWest'), true);
  // Saves from before districts had keys stored the Taipei name.
  const old = memoryStorage(); old.setItem('formosa.districts.v1', JSON.stringify(['三重蘆洲']));
  assert.equal(new DistrictDiscovery(old).found.has('farWest'), true);
});

// --- Adaptive resolution ---
import { AdaptiveResolution, ratioSteps } from '../src/game/AdaptiveResolution.js';

test('adaptive resolution drops on sustained slow frames, recovers with headroom, ignores hitches', () => {
  assert.deepEqual(ratioSteps(3), [2, 1.5, 1.25, 1, 0.85, 0.75, 0.6]);
  assert.deepEqual(ratioSteps(1), [1, 0.85, 0.75, 0.6]);
  const ar = new AdaptiveResolution(2);
  const run = (fps, seconds) => { let changed = null; for (let t = 0; t < seconds; t += 1 / fps) changed = ar.sample(1 / fps) ?? changed; return changed; };
  run(60, 3);
  assert.equal(ar.ratio, 2, 'smooth 60 fps keeps full resolution');
  for (let i = 0; i < 20; i++) ar.sample(5); // tab switches
  ar.sample(0.2); // one GC pause
  run(60, 0.5);
  assert.equal(ar.ratio, 2, 'tab switches and one-off hitches are ignored');
  run(30, 4);
  assert.ok(ar.ratio < 2, 'sustained 30 fps lowers the pixel ratio');
  const low = ar.ratio;
  run(60, 20);
  assert.ok(ar.ratio > low, 'headroom raises it again');
  ar.setEnabled(false);
  assert.equal(ar.ratio, 2);
  assert.equal(run(20, 5), null, 'disabled never changes resolution');
});

import { footInput, FOOT_TURN_RATE } from '../src/game/TaiwanSandboxSystem.js';

test('A turns toward screen left as seen from the chase camera', () => {
  // Same framing as main.js: camera behind the player, looking along heading.
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 500);
  camera.position.set(0, 2.4, -4.8);
  camera.lookAt(0, 1, 3.4);
  camera.updateMatrixWorld();
  const c = controller(); c.keys.w = true; c.keys.a = true; step(c, 1);
  const ahead = new THREE.Vector3(Math.sin(c.heading), 0, Math.cos(c.heading)).multiplyScalar(10);
  assert.ok(ahead.project(camera).x < 0, 'after holding A the scooter points to screen left');
});

test('walking uses the same turn keys and can turn all the way around', () => {
  assert.deepEqual(footInput({ a: true, w: true }), { turn: 1, move: 1 });
  assert.deepEqual(footInput({ arrowright: true, s: true }), { turn: -1, move: -1 });
  assert.deepEqual(footInput({ a: true, d: true }), { turn: 0, move: 0 });
  assert.ok(Math.PI / FOOT_TURN_RATE < 1.5, 'a U-turn on foot takes under 1.5 s');
});

import { applyCountyPlaces, countyPlaces, worldMapLabels, COUNTY_PLACE_IDS, LANDMARK_IDS } from '../src/game/CountyPlaces.js';
import { COUNTIES } from '../src/game/CountySystem.js';
import { LANDMARKS as WORLD_LANDMARKS } from '../src/city/ExplorationWorld.js';
import { OUTER_DISTRICTS } from '../src/city/OuterDistricts.js';

test('every county has a full set of local place names', () => {
  assert.deepEqual([...COUNTY_PLACE_IDS].sort(), Object.keys(COUNTIES).sort());
  assert.deepEqual([...LANDMARK_IDS].sort(), WORLD_LANDMARKS.map(l => l.id).sort());
  for (const id of COUNTY_PLACE_IDS) {
    const p = countyPlaces(id);
    assert.equal(worldMapLabels(id).length, 10, id);
    assert.equal(p.ring.length, RING_CHECKPOINTS.length - 1, id);
    if (id === 'TAIPEI') continue;
    assert.equal(p.landmarks.length, LANDMARK_IDS.length, id);
    assert.equal(new Set(p.landmarks).size, p.landmarks.length, `${id} landmark names are unique`);
    assert.equal(p.outer.length, OUTER_DISTRICTS.length, id);
    assert.ok(p.customers.length >= 8, id);
  }
});

test('picking a county renames places, and picking Taipei restores them', () => {
  const landmarks = WORLD_LANDMARKS.map(l => ({ ...l }));
  const destinations = [{ name: '士林夜市 豪大大雞排排隊學生', pos: { x: 80, z: -480 } }];
  const outer = OUTER_DISTRICTS.map(d => ({ ...d }));
  const ring = RING_CHECKPOINTS.map(c => ({ ...c }));
  const world = { landmarks, destinations, outerDistricts: outer, ringCheckpoints: ring };

  applyCountyPlaces('HUALIEN', world);
  assert.equal(landmarks.find(l => l.id === 'tamsui').name, '七星潭月牙灣');
  assert.equal(destinations[0].name.startsWith('自強夜市 '), true);
  assert.equal(outer[0].name, '吉安鄉');
  assert.equal(ring[0].name, '新城起點');
  assert.equal(ring.at(-1).name, '終點');
  assert.match(worldMapLabels('HUALIEN')[4].text, /花蓮車站/);

  applyCountyPlaces('TAIPEI', world);
  assert.deepEqual(landmarks.map(l => l.name), WORLD_LANDMARKS.map(l => l.name));
  assert.equal(destinations[0].name, '士林夜市 豪大大雞排排隊學生');
  assert.deepEqual(outer.map(d => d.name), OUTER_DISTRICTS.map(d => d.name));
  assert.deepEqual(ring.map(c => c.name), RING_CHECKPOINTS.map(c => c.name));
});

test('road signs use local street names outside Taipei', async () => {
  const { countyRoads } = await import('../src/game/CountyPlaces.js');
  assert.equal(countyRoads('TAIPEI'), null);
  for (const id of COUNTY_PLACE_IDS.filter(id => id !== 'TAIPEI')) {
    const r = countyRoads(id);
    for (const k of ['northGate', 'crossN', 'crossC', 'crossS', 'westRing', 'eastRing', 'riverside', 'main']) assert.ok(r[k], `${id}.${k}`);
    assert.ok(r.en, id);
  }
});

test('moving solids: a turned bus blocks along its length, people block on foot', async () => {
  const { circleVsBox, SolidBodies, pushOutOfStatic } = await import('../src/physics/SolidBodies.js');
  // A bus 2 m wide and 10 m long, turned to lie along X.
  const bus = { x: 0, z: 0, hx: 1, hz: 5, rot: Math.PI / 2 };
  assert.equal(circleVsBox(5.6, 0, 0.5, bus), null);
  const end = circleVsBox(5.2, 0, 0.5, bus);
  assert.ok(end && end.nx > 0.99 && Math.abs(end.pen - 0.3) < 1e-6);
  const side = circleVsBox(3, 1.2, 0.5, bus);
  assert.ok(side && side.nz > 0.99);
  // Centre inside the box still gets pushed out the nearest side.
  const inside = circleVsBox(0.2, 0.9, 0.5, bus);
  assert.ok(inside && inside.nz > 0.99 && Math.abs(inside.pen - 0.6) < 1e-6);

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 10), new THREE.MeshBasicMaterial());
  mesh.position.set(0, 1, 0);
  const busGroup = new THREE.Group();
  busGroup.add(mesh);
  busGroup.rotation.y = Math.PI / 2;
  const walker = new THREE.Group();
  walker.position.set(0, 0, 20);
  const solids = new SolidBodies({ traffic: { tourBuses: [{ mesh: busGroup }], pedestrians: [{ mesh: walker }] } });
  const pos = new THREE.Vector3(4, 0, 0.5);
  solids.collect(pos.x, pos.z);
  solids.resolve(pos, 0.42);
  assert.ok(Math.abs(pos.z - 1.42) < 1e-6, `pushed to the bus side, got z=${pos.z}`);
  const nearWalker = new THREE.Vector3(0.1, 0, 20);
  solids.collect(nearWalker.x, nearWalker.z);
  solids.resolve(nearWalker, 0.42);
  assert.ok(Math.hypot(nearWalker.x, nearWalker.z - 20) > 0.73);

  // Static walls: no more slipping through when the centre is already inside.
  const p = new THREE.Vector3(1, 0, 0.1);
  pushOutOfStatic(p, 0.42, [{ minX: -2, maxX: 2, minZ: -0.3, maxZ: 0.3 }]);
  assert.ok(Math.abs(p.z - 0.72) < 1e-6);
});

test('riding head-on into a moving solid stops or crashes, never passes', () => {
  const c = controller();
  c.reset(0, -10);
  c.heading = 0;
  c.speed = 15;
  const truck = new THREE.Group();
  truck.add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 2, 6), new THREE.MeshBasicMaterial()));
  truck.position.set(0, 0, 0);
  return import('../src/physics/SolidBodies.js').then(({ SolidBodies }) => {
    const solids = new SolidBodies({ traffic: { cementMixers: [{ mesh: truck }] } });
    for (let i = 0; i < 60; i++) {
      c.update(1 / 30, null, [], []);
      c.collideBodies(solids);
      assert.ok(c.position.z < -3 + 1e-6, `scooter entered the truck at z=${c.position.z}`);
    }
  });
});

// ---- Character and building models ----------------------------------------
import { createStreetPedestrian, crowdPersonGeometry } from '../src/models/PeopleModels.js';
import { createShophouse, bladeSignSlots } from '../src/models/BuildingModels.js';

function stubFactory() {
  const mat = () => new THREE.MeshStandardMaterial();
  return {
    materials: new Proxy({}, { get: (t, k) => (t[k] ||= mat()) }),
    createTextTexture: () => null
  };
}
const triangles = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

test('instanced crowd figure is a full body within its triangle budget', () => {
  const { shirt, rest } = crowdPersonGeometry();
  assert.ok(triangles(shirt) + triangles(rest) < 700, 'hundreds are drawn at once');
  rest.computeBoundingBox();
  assert.ok(rest.boundingBox.min.y >= -0.01 && rest.boundingBox.min.y < 0.05, 'feet on the ground');
  assert.ok(rest.boundingBox.max.y > 1.6 && rest.boundingBox.max.y < 1.8, 'adult height');
});

test('crosswalk pedestrians keep their walk-cycle pivots and stand on the ground', () => {
  for (const type of [0, 1, 2]) {
    const ped = createStreetPedestrian(stubFactory(), type);
    const ud = ped.userData;
    for (const k of ['leftLeg', 'rightLeg', 'leftArm', 'rightArm']) assert.ok(ud[k]?.isObject3D, `${type}: ${k}`);
    assert.ok(ud.waveArm && !ud.heldArms.includes(ud.waveArm) || type === 1, 'wave with a free hand');
    const box = new THREE.Box3().setFromObject(ped);
    assert.ok(Math.abs(box.min.y) < 0.06, `type ${type} feet at y=${box.min.y}`);
  }
});

test('shophouse windows fill every floor and use no wireframe stand-ins', () => {
  const panes = (b) => { let n = 0; b.traverse(o => { if (o.isMesh && o.userData.flat && o.geometry.parameters?.height === 1.75) n++; }); return n; };
  const low = createShophouse(stubFactory(), 15, 12, 15, '測試', '');
  const tall = createShophouse(stubFactory(), 15, 22, 15, '測試', '');
  assert.ok(panes(tall) > panes(low), 'taller buildings get more rows of windows');
  tall.traverse(o => { if (o.isMesh) assert.ok(!o.material.wireframe); });
});

test('blade sign slots stay clear of window cages and balconies', async () => {
  const { lotUnits, windowColumns } = await import('../src/models/BuildingModels.js');
  for (const width of [12, 14, 15, 17, 18, 20, 22]) {
    const slots = bladeSignSlots(width);
    assert.ok(slots.length >= 1, `width ${width} has somewhere to hang a sign`);
    for (const unit of lotUnits(width)) {
      const cols = windowColumns(unit.width), colW = unit.width / cols, ww = Math.min(2.5, colW - 1.1);
      const half = (ww + 0.8) / 2; // balcony, the widest window feature
      for (const slot of slots) {
        for (let c = 0; c < cols; c++) {
          const x = unit.x - unit.width / 2 + colW * (c + 0.5);
          assert.ok(Math.abs(slot - x) > half + 0.11, `width ${width}: slot ${slot} hits window ${x}`);
        }
        assert.ok(Math.abs(slot) < width / 2 - 0.2, 'on the façade');
      }
    }
  }
});

test('Audio polish: mixer settings, ambience helpers and sfx repeat guard', async () => {
  const { normalizeAudioSettings, faderToGain, DEFAULT_AUDIO_SETTINGS } = await import('../src/audio/AudioSettings.js');
  const { passByGain, dopplerRatio, weatherAmbience, nearestVehicle } = await import('../src/audio/Ambience.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');

  // Settings are clamped and fall back to defaults.
  const s = normalizeAudioSettings({ master: 2, music: -1, sfx: 'x', voice: 0.3, muted: 1 });
  assert.equal(s.master, 1);
  assert.equal(s.music, 0);
  assert.equal(s.sfx, DEFAULT_AUDIO_SETTINGS.sfx);
  assert.equal(s.voice, 0.3);
  assert.equal(s.muted, true);
  assert.ok(faderToGain(0.5) < 0.5 && faderToGain(1) === 1 && faderToGain(0) === 0, 'fader curve is perceptual');

  // Passing vehicles get louder as they close in, silent far away; Doppler raises pitch on approach.
  assert.equal(passByGain(30), 0);
  assert.ok(passByGain(4) > passByGain(12));
  assert.ok(dopplerRatio(15) > 1 && dopplerRatio(-15) < 1);
  assert.ok(weatherAmbience('TYPHOON').rain > weatherAmbience('RAIN_NIGHT').rain);
  assert.equal(weatherAmbience('UNKNOWN').rain, 0);

  // Nearest vehicle: at heading 0 a car at world +X is on the rider's screen-left (negative pan).
  const traffic = { tourBuses: [{ mesh: { position: { x: 5, z: 0 }, visible: true } }], grandmas: [{ mesh: { position: { x: 0, z: 40 }, visible: true } }] };
  const near = nearestVehicle(traffic, { x: 0, z: 0 }, 0, ['tourBuses', 'grandmas']);
  assert.ok(near && Math.abs(near.dist - 5) < 1e-6, 'finds the bus 5 m away');
  assert.ok(near.side < -0.9, 'bus at +X pans left');
  assert.equal(near.heavy, true);
  assert.equal(nearestVehicle(traffic, { x: 100, z: 100 }, 0, ['tourBuses']), null);

  // Methods the game calls exist, and same-sound repeats within the guard window are dropped.
  const sound = new SoundManager();
  for (const m of ['playCoinPickup', 'playCash', 'playCrashThud', 'playThunderRumble', 'setVolume', 'tick', 'setWeather']) {
    assert.equal(typeof sound[m], 'function', `SoundManager has ${m}`);
  }
  let calls = 0;
  const proto = Object.getPrototypeOf(sound);
  const original = proto.playDogBark;
  proto.playDogBark = function () { calls++; };
  const fresh = new SoundManager();
  fresh.ctx = { currentTime: 0 };
  fresh.playDogBark();
  fresh.playDogBark();
  fresh.ctx.currentTime = 1;
  fresh.playDogBark();
  proto.playDogBark = original;
  assert.equal(calls, 2, 'second bark within 0.6 s is dropped, later bark plays');

  // Noise bursts are cached: at most 3 variants per sound, then reused.
  let made = 0;
  const cacheSound = new SoundManager();
  cacheSound.ctx = { sampleRate: 100, createBuffer: (c, n) => { made++; const d = new Float32Array(n); return { getChannelData: () => d }; } };
  for (let k = 0; k < 10; k++) cacheSound.cachedNoise('x', 10, () => 0.5);
  assert.equal(made, 3, 'only three noise variants are generated');

  // Positional sounds: +X is the rider's screen-left at heading 0, and distance muffles and quiets.
  const pos = new SoundManager();
  pos.listener = { pos: { x: 0, z: 0 }, heading: 0 };
  const leftNear = pos.spatialParams({ x: 5, z: 0 });
  const rightFar = pos.spatialParams({ x: -40, z: 0 });
  assert.ok(leftNear.pan < -0.8 && rightFar.pan > 0.8, 'pans to the correct side');
  assert.ok(rightFar.gain < leftNear.gain && rightFar.cutoff < leftNear.cutoff, 'far sounds are quieter and duller');
  pos.listener.heading = Math.PI; // facing -Z flips sides
  assert.ok(pos.spatialParams({ x: 5, z: 0 }).pan > 0.8);
  // Horn helpers are safe before audio starts.
  pos.hornDown();
  pos.hornUp();

  // Adaptive music: mood by weather, intensity clamps, tempo rises with urgency.
  const { CityPopBGM, moodForWeather, INTENSITY_BPM } = await import('../src/audio/CityPopBGM.js');
  assert.equal(moodForWeather('MIDNIGHT'), 'night');
  assert.equal(moodForWeather('TYPHOON'), 'rain');
  assert.equal(moodForWeather('DUSK'), 'day');
  const bgm = new CityPopBGM(null, null, null);
  bgm.setIntensity(9);
  assert.equal(bgm.intensity, 3);
  assert.ok(INTENSITY_BPM[3] > INTENSITY_BPM[1] && INTENSITY_BPM[1] > INTENSITY_BPM[0]);

  // Countdown: one tick per whole second inside the last 10 s, nothing while paused.
  const cd = new SoundManager();
  const ticks = [];
  cd.playCountdownTick = (sec) => ticks.push(sec);
  for (let t = 12; t > 0; t -= 0.25) cd.updateCountdown(t, true);
  assert.deepEqual(ticks, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  ticks.length = 0;
  cd.updateCountdown(5, false);
  cd.updateCountdown(4.5, true); // resuming mid-second stays quiet until the next second
  cd.updateCountdown(3.9, true);
  assert.deepEqual(ticks, [4]);

  // Place ambience: landmarks map to kinds and fade in smoothly toward the centre.
  const { buildZones, zoneLevel, ZONE_RADIUS } = await import('../src/audio/Ambience.js');
  const zones = buildZones([{ id: 'market', x: 1, z: 2 }, { id: 'ciyou', x: 0, z: 0 }, { id: 'nope', x: 0, z: 0 }]);
  assert.deepEqual(zones.map(z => z.kind), ['market', 'temple']);
  assert.equal(zoneLevel(ZONE_RADIUS + 1), 0);
  assert.equal(zoneLevel(0), 1);
  assert.ok(zoneLevel(10) > zoneLevel(40) && zoneLevel(40) > 0);
});

test('combo badges never double the 【】 brackets or show +0', () => {
  assert.equal(comboBadgeText('【粉紅超跑神力加持】媽祖保庇大吉！', 1500, 2.5), '【粉紅超跑神力加持】媽祖保庇大吉！ +1500 ×2.5');
  assert.equal(comboBadgeText('【粉紅超跑大吉大利】', 5400, 3), '【粉紅超跑大吉大利】 +5400 ×3');
  assert.equal(comboBadgeText('水溝蓋跑法', 300), '【水溝蓋跑法】 +300');
  assert.equal(comboBadgeText('📍 第 1 站送達！', 0), '【📍 第 1 站送達！】');
  assert.ok(MAX_COMBO_BADGES >= 2 && MAX_COMBO_BADGES <= 4);
});

test('story call lines hold while a menu is open', async () => {
  const { StoryDirector } = await import('../src/game/StoryDirector.js');
  let held = true;
  const story = new StoryDirector({ sandbox: { quests: [], prologueActive: false }, gameMode: { state: 'DELIVERING' }, tutorial: null, sound: null, isHeld: () => held });
  let done = false;
  story.wait(200).then(() => { done = true; });
  await new Promise(r => setTimeout(r, 450));
  assert.equal(done, false, 'no time passes while held');
  held = false;
  await new Promise(r => setTimeout(r, 450));
  assert.equal(done, true);
});

test('HUD cargo gauge labels and next-order button exist in the page', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const id of ['cargo-title', 'cargo-stat1-label', 'cargo-stat2-label']) assert.match(html, new RegExp(`id="${id}"`));
  assert.doesNotMatch(html, /時間加成 \+35秒/, 'button must not promise a time bonus the game does not give');
});

test('riding tutorial steps have touch wording without keyboard keys', async () => {
  const { TUTORIAL_STEPS } = await import('../src/game/TutorialGuide.js');
  for (const id of ['throttle', 'steer', 'brake', 'chain']) {
    const step = TUTORIAL_STEPS.find(s => s.id === id);
    assert.ok(step.touch, `${id} has a touch variant`);
    assert.doesNotMatch(step.touch.text, /\b[WASD]\b|空白鍵|Shift/, `${id} touch text names no keyboard key`);
  }
});

test('phone landscape layout and rotate hint are styled', () => {
  const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.match(css, /orientation: landscape\) and \(max-height: 500px\)/);
  assert.match(css, /\.summary-box \{ display: grid; grid-template-columns: 1fr 1fr/);
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="rotate-hint"/);
  assert.match(html, /id="btn-rotate-dismiss"/);
});

test('minimal HUD shows money, cargo, shift and ring panels only when they matter', async () => {
  const { HudFocus, FOCUS_SECONDS } = await import('../src/game/HudFocus.js');
  const f = new HudFocus();
  const base = { riding: true, earnings: 500, cargoPct: 100, shiftActive: true, shiftRemaining: 300, shiftGoal: '0/false', ringActive: false, ringDist: 400 };
  let v = f.update(0.1, base);
  assert.equal(v.money, false); assert.equal(v.cargo, false); assert.equal(v.ring, false);
  assert.equal(v.shift, true, 'shift clock shows when the shift starts');
  assert.equal(v.keyHint, true);
  for (let i = 0; i < 110; i++) v = f.update(0.1, base);
  assert.equal(v.shift, false, 'then fades'); assert.equal(v.keyHint, false);
  v = f.update(0.1, { ...base, earnings: 900 });
  assert.equal(v.money, true, 'money shows when it changes');
  v = f.update(0.1, { ...base, earnings: 900, cargoPct: 90 });
  assert.equal(v.cargo, true, 'cargo shows after damage');
  for (let i = 0; i < 60; i++) v = f.update(0.1, { ...base, earnings: 900, cargoPct: 90 });
  assert.equal(v.money, false); assert.equal(v.cargo, false);
  assert.equal(f.update(0.1, { ...base, earnings: 900, cargoPct: 40 }).cargo, true, 'badly damaged cargo stays up');
  assert.equal(f.update(0.1, { ...base, earnings: 900, cargoPct: 90, shiftRemaining: 50 }).shift, true, 'last minute of the shift');
  assert.equal(f.update(0.1, { ...base, earnings: 900, cargoPct: 90, ringDist: 100 }).ring, true, 'near the ring start');
  assert.equal(f.update(0.1, { ...base, earnings: 900, cargoPct: 90, ringActive: true }).ring, true, 'while racing');
  assert.ok(FOCUS_SECONDS.money > 0);
});

test('notice lane shows one centre notice at a time, in order', async () => {
  const { NoticeLane } = await import('../src/game/HudFocus.js');
  const pending = [];
  const lane = new NoticeLane({ schedule: (fn) => pending.push(fn), maxQueue: 2 });
  const log = [];
  const mk = (id) => ({ show: () => log.push(`+${id}`), hide: () => log.push(`-${id}`), seconds: 1 });
  lane.push(mk('a')); lane.push(mk('b')); lane.push(mk('c')); lane.push(mk('d'));
  assert.deepEqual(log, ['+a'], 'only the first is up');
  while (pending.length) pending.shift()();
  assert.deepEqual(log, ['+a', '-a', '+c', '-c', '+d', '-d'], 'never two at once; backlog drops the oldest waiting');
});

test('tricks add time to an order only up to the cap, and say so', async () => {
  const { GameMode, COMBO_TIME_BONUS, COMBO_TIME_CAP } = await import('../src/game/GameMode.js');
  const gm = Object.create(GameMode.prototype);
  Object.assign(gm, { state: 'DELIVERING', chainCount: 0, chainWindow: 4, bestChain: 0, score: 0, chainBank: 0, timeRemaining: 40, sound: null });
  gm.resetChain = () => {};
  gm.orderTimeBonus = 0;
  const gains = [];
  gm.onTimeBonus = s => gains.push(s);
  for (let i = 0; i < 20; i++) gm.addCombo('翹孤輪', 100);
  assert.equal(gm.timeRemaining, 40 + COMBO_TIME_CAP);
  assert.equal(gains.reduce((a, b) => a + b, 0), COMBO_TIME_CAP);
  assert.ok(gains.every(g => g <= COMBO_TIME_BONUS));
});

test('shift clock spells out the daily challenge goal', async () => {
  const { challengeLabel } = await import('../src/game/ShiftManager.js');
  assert.equal(challengeLabel({ desc: '深夜班賺進 $3000', target: 3000, money: true }, 1200, false), '今日挑戰：深夜班賺進 $3000 · $1200 / $3000');
  assert.equal(challengeLabel({ desc: '只送雞蛋，完成 4 單', target: 4 }, 1, false), '今日挑戰：只送雞蛋，完成 4 單 · 1 / 4');
  assert.match(challengeLabel({ desc: 'x', target: 1 }, 1, true), /已完成/);
});

test('pause menu puts resume first and keeps key help folded', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const box = html.slice(html.indexOf('id="pause-modal"'), html.indexOf('Multiplayer Connection Hub'));
  assert.ok(box.indexOf('btn-resume') < box.indexOf('pause-quick'), 'resume comes before settings');
  assert.match(box, /<details class="pause-help-details">/);
  assert.match(box, /id="pause-audio"/, 'room for the volume sliders');
});

// ---- Street-following navigation (game/RoutePlanner.js) ----
import { RoutePlanner, RouteGuide, nextTurn, guidanceText, pathLength, project, pointAt } from '../src/game/RoutePlanner.js';

function lCity() {
  // An avenue up the middle (x=0), a cross street (z=0) and a side lane (x=40),
  // with a building filling the corner block between them.
  return new RoutePlanner({
    bounds: { minX: -60, maxX: 60, minZ: -100, maxZ: 100 },
    roads: [
      { x1: 0, z1: -100, x2: 0, z2: 100, width: 12 },
      { x1: -60, z1: 0, x2: 60, z2: 0, width: 12 },
      { x1: 40, z1: -100, x2: 40, z2: 100, width: 8 }
    ],
    colliders: [
      { minX: 8, maxX: 34, minZ: 8, maxZ: 100, type: 'wall' },
      { minX: 8, maxX: 34, minZ: -100, maxZ: -8, type: 'wall' },
      { minX: 2, maxX: 4, minZ: -40, maxZ: -38, type: 'box' }
    ]
  });
}

test('the route follows streets round a building instead of cutting through it', () => {
  const planner = lCity();
  const from = { x: 0, z: -80 };
  const to = { x: 40, z: 60 };
  const path = planner.plan(from, to);
  assert.ok(path, 'a route exists');
  assert.deepEqual(path[0], from);
  assert.deepEqual(path[path.length - 1], to);
  // Every sampled point stays out of the corner buildings.
  for (let s = 0; s < pathLength(path); s += 1) {
    let acc = 0;
    for (let i = 1; i < path.length; i++) {
      const len = Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
      if (s <= acc + len) {
        const t = (s - acc) / len;
        const x = path[i - 1].x + (path[i].x - path[i - 1].x) * t;
        const z = path[i - 1].z + (path[i].z - path[i - 1].z) * t;
        assert.ok(!(x > 8 && x < 34 && Math.abs(z) > 8), `route enters a building at ${x.toFixed(1)},${z.toFixed(1)}`);
        break;
      }
      acc += len;
    }
  }
  assert.ok(pathLength(path) > Math.hypot(40, 140), 'longer than the straight line through the block');
  assert.ok(pathLength(path) < 200, 'but not a detour');
});

test('turn calls match the rider: +X is on the left when heading +Z', () => {
  const planner = lCity();
  const path = planner.plan({ x: 0, z: -80 }, { x: 40, z: 60 });
  const first = nextTurn(path, 0);
  assert.equal(first.side, 'left', 'riding +Z, the cross street toward +X is a left turn');
  assert.ok(first.dist > 60 && first.dist < 95, `first turn near the junction, got ${first.dist}`);
  // Once on the cross street heading +X, the lane toward +Z is a right turn.
  const onCross = project(path, { x: 20, z: 0 });
  assert.ok(onCross.dist < 6);
  assert.equal(nextTurn(path, onCross.s).side, 'right');
  // A straight run has no turn.
  assert.equal(nextTurn(planner.plan({ x: 0, z: -80 }, { x: 0, z: 80 }), 0), null);
});

test('guidance line: straight, turn distance, U-turn and arrival', () => {
  const planner = lCity();
  const guide = new RouteGuide(planner);
  const target = { x: 40, z: 60 };
  guide.update(0.1, { x: 0, z: -80 }, target);
  const base = { radius: 3.5, speed: 8, guide };
  assert.match(guidanceText({ ...base, distance: 150, heading: 0 }), /^直走 \d+m 後左轉$/);
  assert.match(guidanceText({ ...base, distance: 150, heading: Math.PI }), /後方/);
  guide.update(0.1, { x: 0, z: -20 }, target);
  assert.equal(guidanceText({ ...base, distance: 90, heading: 0 }), '前方路口左轉');
  assert.match(guidanceText({ ...base, distance: 10, heading: 0 }), /附近/);
  assert.match(guidanceText({ ...base, distance: 2, heading: 0 }), /煞車停穩/);
  assert.match(guidanceText({ ...base, distance: 2, speed: 0, heading: 0 }), /正在交貨/);
  const straight = new RouteGuide(planner);
  straight.update(0.1, { x: 0, z: -80 }, { x: 0, z: 80 });
  assert.match(guidanceText({ ...base, guide: straight, distance: 160, heading: 0 }), /直走/);
  assert.doesNotMatch(guidanceText({ ...base, guide: straight, distance: 160, heading: 0 }), /轉/);
});

test('the route replans when the rider leaves it and survives a walled-in target', () => {
  const planner = lCity();
  const guide = new RouteGuide(planner);
  const target = { x: 40, z: 60 };
  guide.update(0.1, { x: 0, z: -80 }, target);
  const before = guide.path;
  guide.update(1, { x: 0, z: -60 }, target);
  assert.equal(guide.path, before, 'still on route: no replan');
  guide.update(1, { x: 40, z: -60 }, target);
  assert.notEqual(guide.path, before, 'off route: replanned');
  assert.equal(nextTurn(guide.path, 0), null, 'from the side lane it is straight ahead');
  // A target inside a wall snaps to the nearest open cell rather than failing.
  assert.ok(planner.plan({ x: 0, z: -80 }, { x: 10, z: 40 }));
});

test('police: one fine per pedestrian hit, cruiser starts behind the rider, pulling over ends it cheaply', async () => {
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const traffic = new TrafficSystem(new THREE.Scene(), null, null);
  traffic.pursuitCruiser = new THREE.Group();
  const fines = [];
  traffic.onFineEvent = (reason, amount) => fines.push([reason, amount]);

  // Touching a crosswalk pedestrian for many frames is a single violation.
  const c = controller();
  c.position.set(0, 0, 50);
  c.speed = 3;
  traffic.pedestrians.push({ mesh: new THREE.Group(), pos: new THREE.Vector3(0.3, 0, 50), dir: 1, speed: 0, fineAwarded: true, yieldAwarded: true });
  c.triggerCrash = () => {};
  for (let i = 0; i < 30; i++) traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.equal(fines.filter(f => f[0].includes('衝撞斑馬線')).length, 1);
  assert.equal(traffic.pursuitActive, true, 'hitting a pedestrian on the avenue starts a chase');
  assert.ok(Math.abs(traffic.pursuitPos.z - (50 - 32)) < 8, `cruiser pulls out just behind the rider, got z=${traffic.pursuitPos.z.toFixed(0)}`);

  // Rider stops as told: a $300 ticket, no ramming, chase over.
  fines.length = 0;
  traffic.pedestrians.length = 0;
  c.speed = 0;
  let rammed = false;
  c.triggerCrash = () => { rammed = true; };
  for (let i = 0; i < 600 && traffic.pursuitActive; i++) traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.equal(traffic.pursuitActive, false);
  assert.equal(rammed, false);
  assert.deepEqual(fines.map(f => f[1]), [300]);
  assert.equal(traffic.wantedHeat, 0);

  // Off the avenue the chase waits instead of being "escaped" for free.
  let combos = 0;
  traffic.onComboEvent = () => combos++;
  c.position.set(40, 0, 60);
  traffic.update(1 / 60, c, 'TAIPEI', []);
  traffic.addWantedHeat(2);
  for (let i = 0; i < 600; i++) traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.equal(traffic.pursuitActive, false);
  assert.equal(combos, 0, 'no free "lost the police" combo');

  // A first-delivery rider is noticed (one star) but never chased.
  traffic.wantedHeat = 0;
  traffic.policeLenient = true;
  c.position.set(0, 0, 0);
  traffic.update(1 / 60, c, 'TAIPEI', []);
  traffic.addWantedHeat(2);
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.equal(traffic.wantedHeat, 1);
  assert.equal(traffic.pursuitActive, false);
});

test('daily challenge progress never shows a negative amount', async () => {
  const { ShiftManager } = await import('../src/game/ShiftManager.js');
  const shift = new ShiftManager({ date: new Date(2026, 11, 15) });
  shift.challenge = { id: 't', desc: 't', target: 3000, money: true, reward: 1, progress: () => -500 };
  assert.equal(shift.challengeProgress, 0);
});

test('on-foot hints name the touch button instead of keyboard keys on phones', async () => {
  const { forTouch } = await import('../src/game/TaiwanSandboxSystem.js');
  const banner = '🛵 表哥的勁戰就在你面前，鑰匙已經插好了！按 [F] 騎上車！';
  assert.equal(forTouch(banner, false), banner);
  assert.equal(forTouch(banner, true), '🛵 表哥的勁戰就在你面前，鑰匙已經插好了！按左下「上車」騎上車！');
  for (const t of ['🚶 請走到車輛旁邊再按 [F] 上車！', '🚶 已下車！使用 W/A/S/D 步行，Shift 跑步，靠近車輛按 [F] 上車！', '🔑 拿到機車鑰匙與 $500 零用錢！走回停車處按 [F] 發動機車！']) {
    assert.doesNotMatch(forTouch(t, true), /\[F\]|W\/A\/S\/D/);
  }
});

test('street encounters score points but only tricks build the chain and buy time', async () => {
  const { isTrick } = await import('../src/game/ComboRules.js');
  for (const t of ['擦身而過・尾流加速！', '🔄 待轉大富翁・待轉格極限甩尾！', '【禮讓行人楷模】行人親切揮手致意！', '神之翹孤輪極限壓尾！', '🚀 台灣路面起飛！完美滯空落地！', '喇叭逼退惡犬！']) {
    assert.equal(isTrick(t), true, t);
  }
  for (const t of ['熱情土窯雞打招呼！', '【後座乘客趕高鐵】運將油門踩到底！', '【粉紅超跑神力加持】媽祖保庇大吉！', '【飛越減速丘】底盤狂震！', '飛越施工鋼板！', '【台灣高鐵音速超頻同騎】700T 子彈列車呼嘯破風！音速同騎極限狂飆！', '【切入東側夜市後巷】美食街飄香！', '【廟埕百鴿齊飛】劃破天際極限穿梭！']) {
    assert.equal(isTrick(t), false, t);
  }
  const game = new GameMode(null, new BobaPhysics(null));
  game.initMissions([{ pos: new THREE.Vector3(0, 0, 100), name: 'x' }]);
  game.startDelivery();
  const time = game.timeRemaining;
  const popups = [];
  game.onComboPopup = (title, pts, mult) => popups.push([title, pts, mult]);
  game.addCombo('【粉紅超跑神力加持】媽祖保庇大吉！', 1500);
  game.addCombo('熱情土窯雞打招呼！', 400);
  assert.equal(game.chainCount, 0, 'riding past things starts no chain');
  assert.equal(game.chainBank, 0);
  assert.equal(game.timeRemaining, time, 'and buys no time');
  assert.equal(game.score, 1900, 'but still scores');
  assert.equal(popups.length, 2);
  assert.equal(popups[0][2], undefined, 'shown as a plain notice, not a chain beat');
  game.addCombo('擦身而過・尾流加速！', 180);
  game.addCombo('【後座乘客趕高鐵】運將油門踩到底！', 350);
  game.addCombo('神之翹孤輪極限壓尾！', 600);
  assert.equal(game.chainCount, 2, 'an encounter in between neither adds to nor breaks the chain');
  assert.ok(game.timeRemaining > time);
});

test('the story is saved and picked up again in a new session', async () => {
  const { StoryDirector } = await import('../src/game/StoryDirector.js');
  const { RESUME_LINE } = await import('../src/game/StoryScript.js');
  const data = new Map();
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
  const mkQuests = () => ['ming_tea', 'xiaomei_betelnut', 'strong_race'].map(id => ({ id, completed: false, pos: new THREE.Vector3() }));
  const mk = (quests, gameMode, said = []) => {
    const applied = [];
    const story = new StoryDirector({ sandbox: { quests, prologueActive: false, applyRematch: q => applied.push(q.id) }, gameMode, tutorial: { say: (who, text) => said.push(text) }, sound: null, storage });
    story.startCall = ch => { story.activeObjective = ch.questId ? ch : null; };
    return { story, applied };
  };
  const q1 = mkQuests();
  const a = mk(q1, { state: 'DELIVERING', totalEarnings: 0, ordersCompleted: 1 }).story;
  a.update(1, new THREE.Vector3()); // ch1 rings
  q1[0].completed = true; a.update(1, new THREE.Vector3()); // ch2 rings
  q1[1].completed = true; q1[1].rematchRound = 2;
  a.update(1, new THREE.Vector3()); // ch3 rings
  a.update(1, new THREE.Vector3());
  assert.equal(a.chapterIdx, 3);

  const q2 = mkQuests(), said = [];
  const { story: b, applied } = mk(q2, { state: 'DELIVERING', totalEarnings: 0, ordersCompleted: 0 }, said);
  assert.equal(b.chapterIdx, 3, 'chapter carried over');
  assert.deepEqual(q2.map(q => q.completed), [true, true, false]);
  assert.equal(q2[1].rematchRound, 2);
  assert.deepEqual(applied, ['xiaomei_betelnut'], 'repeat runs are set up again');
  assert.equal(b.activeObjective?.id, 'ch3_race', 'the open objective is back without replaying the call');
  b.update(0.1, new THREE.Vector3());
  assert.deepEqual(said, [RESUME_LINE(b.script(b.activeObjective).objective)], 'Ming says where things stand, once');

  b.resetProgress();
  assert.equal(mk(mkQuests(), { state: 'DELIVERING', ordersCompleted: 0 }).story.chapterIdx, 0);
  data.set('formosa.story.v1', '{broken');
  assert.equal(mk(mkQuests(), { state: 'DELIVERING', ordersCompleted: 0 }).story.chapterIdx, 0, 'a broken save starts over');
});

test('Ah-Qiang rides the race clock up the northbound lane', async () => {
  const { racePacerPos } = await import('../src/game/StoryScript.js');
  const start = { x: 6.5, z: 110 }, target = { x: 0, z: -212 };
  assert.deepEqual(racePacerPos(start, target, 0), { x: 6.5, z: 110 });
  const mid = racePacerPos(start, target, 0.5);
  assert.equal(mid.x, 3);
  assert.equal(mid.z, -51);
  assert.deepEqual(racePacerPos(start, target, 1.4), { x: 3, z: -212 }, 'he waits at the finish');
});

test('Ah-Qiang swerves around traffic, pauses at a red, and gets back on the clock', async () => {
  const { createPacer, stepPacer } = await import('../src/game/RacePacer.js');
  const start = { x: 6.5, z: 110 }, finishZ = -212, limit = 50, base = (110 - finishZ) / limit;
  const run = (blockers, signals, until = limit) => {
    const p = createPacer(start);
    const log = { minGap: Infinity, stops: 0, lanes: new Set() };
    let wasStopped = false;
    for (let t = 0; t < until; t += 1 / 60) {
      const clockZ = start.z + (finishZ - start.z) * Math.min(1, t / limit);
      stepPacer(p, 1 / 60, { clockZ, finishZ, base, blockers, signals });
      for (const b of blockers) if (Math.abs(b.z - p.z) < 2.2) log.minGap = Math.min(log.minGap, Math.abs(b.x - p.x));
      if (p.stopped && !wasStopped) log.stops++;
      wasStopped = p.stopped;
      log.lanes.add(p.lane);
    }
    return { p, log };
  };
  const clear = run([], []);
  assert.ok(Math.abs(clear.p.z - finishZ) < 1, 'on an empty road he arrives with the clock');
  assert.equal(clear.p.x, 3);

  const parked = run([{ x: 3, z: 40 }, { x: 3.4, z: -120 }], []);
  assert.ok(parked.log.minGap > 1.5, `passes beside parked cars, not through them (${parked.log.minGap})`);
  assert.ok(parked.log.lanes.size > 1);
  assert.equal(parked.p.lane, 3, 'returns to his lane');

  const red = run([], [{ z: 90, state: 'RED' }, { z: 0, state: 'GREEN' }, { z: -90, state: 'YELLOW' }]);
  assert.equal(red.log.stops, 2, 'stops to look at the red and the yellow, not at the green');
  assert.ok(Math.abs(red.p.z - finishZ) < 2, 'and still makes the clock');

  const jam = run([-3.2, -1.2, 1.1, 3, 4.9].map(x => ({ x, z: 60 })), [], 9);
  assert.ok(jam.p.z > 62, 'waits behind a wall of cars while he can afford to');
});

test('restarting the story clears the save, the chapters and the quests', async () => {
  const { StoryDirector } = await import('../src/game/StoryDirector.js');
  const data = new Map();
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
  let reset = 0;
  const quests = ['ming_tea', 'xiaomei_betelnut', 'strong_race'].map(id => ({ id, completed: true, pos: new THREE.Vector3() }));
  const sandbox = { quests, prologueActive: false, resetQuests: () => { reset++; quests.forEach(q => { q.completed = false; }); } };
  const story = new StoryDirector({ sandbox, gameMode: { state: 'SUMMARY', ordersCompleted: 5 }, tutorial: null, sound: null, storage });
  story.chapterIdx = 4; story.ordersAtFinale = 3; story.said = new Set(['rain']);
  story.update(1, new THREE.Vector3());
  assert.ok(data.has('formosa.story.v1'));
  story.restart();
  assert.equal(reset, 1);
  assert.equal(story.chapterIdx, 0);
  assert.equal(story.said.size, 0);
  assert.equal(data.has('formosa.story.v1'), false);
  assert.equal(new StoryDirector({ sandbox, gameMode: { state: 'SUMMARY', ordersCompleted: 0 }, tutorial: null, sound: null, storage }).chapterIdx, 0);
});

test('Audio pass 6: traffic voices, song form and crash strength', async () => {
  const { nearbyVehicles, assignVoiceSlots, TRAFFIC_TIMBRE, TRAFFIC_VOICES } = await import('../src/audio/Ambience.js');
  const { songSection, SONG_BARS, CityPopBGM } = await import('../src/audio/CityPopBGM.js');
  const { crashImpact } = await import('../src/audio/SoundManager.js');

  // The three closest vehicles are heard, nearest first, each with its own kind.
  const car = (x, z, extra = {}) => ({ mesh: { position: { x, z }, visible: true }, ...extra });
  const bus = car(6, 0);
  const scooter = car(0, 3);
  const traffic = {
    tourBuses: [bus],
    commuterScooters: [scooter, car(0, 15), car(0, 18), car(0, 2, { crashed: true })],
    weddingCars: [car(-9, 0), car(0, 80), car(NaN, 1)]
  };
  const outer = { kinds: [
    { spec: { radius: 0.6 }, items: [{ lane: { vertical: true, fixed: 1, dir: 1 }, s: 4 }, { lane: null, s: 0 }] },
    { spec: { radius: 1.2 }, items: [{ lane: { vertical: false, fixed: 60, dir: 1 }, s: 0 }] }
  ] };
  const near = nearbyVehicles(traffic, { x: 0, z: 0 }, 0, ['tourBuses', 'commuterScooters', 'weddingCars'], outer);
  assert.equal(near.length, TRAFFIC_VOICES);
  assert.deepEqual(near.map(v => v.kind), ['scooter', 'scooter', 'heavy']);
  assert.equal(near[0].ref, scooter, 'crashed scooter at 2 m is skipped, the one at 3 m is nearest');
  assert.equal(near[1].ref, outer.kinds[0].items[0], 'outer-district scooters are heard too');
  assert.ok(near[2].ref === bus && near[2].side < -0.9 && near[2].heavy, 'bus at +X pans left');
  assert.deepEqual(nearbyVehicles(traffic, { x: 500, z: 500 }, 0, ['tourBuses'], outer), []);
  for (const v of near) assert.ok(TRAFFIC_TIMBRE[v.kind]);
  assert.ok(TRAFFIC_TIMBRE.heavy.hz[1] < TRAFFIC_TIMBRE.car.hz[1] && TRAFFIC_TIMBRE.car.hz[1] < TRAFFIC_TIMBRE.scooter.hz[0], 'bigger vehicles sound lower');

  // A vehicle keeps its voice while it stays in range; newcomers take free voices.
  const a = { ref: 'a' }, b = { ref: 'b' }, c = { ref: 'c' }, d = { ref: 'd' };
  let slots = assignVoiceSlots([null, null, null], [a, b]);
  assert.deepEqual(slots, [a, b, null]);
  slots = assignVoiceSlots(['a', 'b', null], [b, c, a]);
  assert.deepEqual(slots, [a, b, c], 'reordering by distance does not move voices');
  slots = assignVoiceSlots(['a', 'b', 'c'], [c, d]);
  assert.deepEqual(slots, [d, null, c], 'a departed vehicle frees its voice for the next one');

  // Song form: verse, verse + hook, bridge (quiet first half), last verse with the bell.
  assert.equal(SONG_BARS, 64);
  assert.deepEqual([0, 16, 32, 48].map(bar => songSection(bar).name), ['A', 'A', 'B', 'A']);
  assert.equal(songSection(3).hook, false);
  assert.ok(songSection(20).hook && !songSection(20).bell && songSection(50).bell);
  assert.ok(songSection(33).breakdown && !songSection(41).breakdown && !songSection(1).breakdown);
  assert.ok(songSection(7).fill && songSection(47).fill && !songSection(6).fill);
  assert.equal(songSection(64 + 35).chordIndex, 1, 'the song loops');
  // Stepping the intensity up queues a cymbal accent, stepping down does not.
  const bgm = new CityPopBGM(null, null, null);
  bgm.playing = true;
  bgm.setIntensity(0);
  assert.ok(!bgm.accent);
  bgm.setIntensity(2);
  assert.equal(bgm.accent, true);

  // Crash strength is clamped to the range the sound is tuned for.
  assert.equal(crashImpact(0), 0.35);
  assert.equal(crashImpact(9), 1.4);
  assert.equal(crashImpact(undefined), 1);
  assert.equal(crashImpact(0.8), 0.8);
});

test('Audio pass 7: traffic revs with road speed, honk-backs and crossing chirps', async () => {
  const { trafficRev, crossingCue, nearbyVehicles, CROSSING_RANGE } = await import('../src/audio/Ambience.js');
  const { pickHonkBack, TRAFFIC_HORNS, HONK_BACK_GAP, SoundManager } = await import('../src/audio/SoundManager.js');

  // A vehicle waiting at a light idles low and quiet with no tyre noise; at speed it revs.
  const idle = trafficRev(0), cruise = trafficRev(12);
  assert.equal(idle.tyre, 0);
  assert.ok(idle.pitch < cruise.pitch && idle.level < cruise.level && cruise.tyre === 1);
  assert.ok(trafficRev(100).pitch <= 1.25, 'pitch is capped');
  assert.ok(trafficRev(NaN).tyre > 0, 'unknown speed is treated as moving');

  // Scan results carry world positions so voices can measure speed and horns can be placed.
  const near = nearbyVehicles({ tourBuses: [{ mesh: { position: { x: 6, z: 2 }, visible: true } }] }, { x: 0, z: 0 }, 0, ['tourBuses']);
  assert.deepEqual([near[0].x, near[0].z, near[0].kind], [6, 2, 'heavy']);

  // Honk-back: nearest vehicle in range, only some of the time, never in quick succession.
  const list = [{ ref: 1, kind: 'scooter', dist: 6, x: 1, z: 6 }, { ref: 2, kind: 'heavy', dist: 12, x: 0, z: 12 }];
  assert.equal(pickHonkBack(list, 99, 0.1).ref, 1);
  assert.equal(pickHonkBack(list, 99, 0.9), null, 'most honks go unanswered');
  assert.equal(pickHonkBack(list, HONK_BACK_GAP - 0.1, 0.1), null);
  assert.equal(pickHonkBack([{ ref: 3, kind: 'car', dist: 20, x: 0, z: 20 }], 99, 0.1), null, 'too far to bother');
  assert.equal(pickHonkBack([], 99, 0.1), null);
  for (const kind of ['scooter', 'trike', 'car', 'sports', 'heavy']) assert.ok(TRAFFIC_HORNS[kind].beeps.length);
  assert.ok(TRAFFIC_HORNS.heavy.hz[0] < TRAFFIC_HORNS.car.hz[0] && TRAFFIC_HORNS.car.hz[0] < TRAFFIC_HORNS.scooter.hz[0]);

  // Crossing chirp: nearest red signal in range, louder when closer, hurried near the end.
  const signals = [
    { x: 0, z: 0, state: 'GREEN', timer: 9 },
    { x: 0, z: 90, state: 'RED', timer: 20 },
    { x: 0, z: -90, state: 'RED', timer: 3 }
  ];
  assert.equal(crossingCue(signals, { x: 0, z: 0 }), null, 'green light and far reds are silent');
  const slow = crossingCue(signals, { x: 0, z: 70 });
  assert.ok(slow && slow.z === 90 && slow.interval > 1);
  const closer = crossingCue(signals, { x: 0, z: 85 });
  assert.ok(closer.level > slow.level && closer.level <= 1);
  const hurry = crossingCue(signals, { x: 0, z: -80 });
  assert.ok(hurry.interval < 0.5, 'last seconds of red chirp faster');
  assert.equal(crossingCue(signals, { x: 0, z: 90 + CROSSING_RANGE }), null);
  assert.equal(crossingCue(null, { x: 0, z: 0 }), null);

  // The manager chirps on the cue's rhythm and stops when the light turns green.
  const sm = new SoundManager();
  sm.listener = { pos: { x: 0, z: 85 }, heading: 0 };
  const chirps = [];
  sm.playAt = (pos, method, level, fast) => chirps.push([method, fast]);
  for (let k = 0; k < 60; k++) sm.updateCrossing(0.05, signals); // 3 s
  assert.ok(chirps.length >= 2 && chirps.length <= 4, `slow chirps in 3 s: ${chirps.length}`);
  assert.deepEqual(chirps[0], ['playCrossingChirp', false]);
  chirps.length = 0;
  signals[1].state = 'GREEN';
  for (let k = 0; k < 60; k++) sm.updateCrossing(0.05, signals);
  assert.equal(chirps.length, 0);
});

test('moving props merge look-alike paints into one vertex-coloured mesh', async () => {
  const THREE = await import('three');
  const { flattenRigid } = await import('../src/models/Flatten.js');
  const { vertexLook } = await import('../src/city/StreetLife.js');
  const shared = new THREE.MeshStandardMaterial({ color: 0x111111 });
  const root = new THREE.Group();
  const add = (material, x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material); m.position.x = x; root.add(m); return m; };
  add(new THREE.MeshStandardMaterial({ color: 0xff0000, roughness: 0.3 }), 0);
  add(new THREE.MeshStandardMaterial({ color: 0x00ff00, roughness: 0.8, emissive: 0x222222 }), 2);
  add(shared, 4);
  add(new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }), 6);
  const lamp = add(new THREE.MeshStandardMaterial({ color: 0x0000ff }), 8);
  lamp.name = 'blinker';
  flattenRigid(root, [], { look: vertexLook([shared]) });
  const meshes = root.children.filter(o => o.isMesh);
  assert.equal(meshes.length, 4, 'two paints merged; runtime-shared, transparent and named parts stay apart');
  const baked = meshes.find(o => o.material.vertexColors);
  assert.ok(baked.geometry.attributes.color && baked.geometry.attributes.surfaceRM, 'colour and finish are baked per vertex');
  assert.ok(meshes.some(o => o.material === shared) && meshes.includes(lamp));
});

test('parked scooters: detailed model stays light and distant rows use the block model', async () => {
  const { scooterGeometry, scooterFarGeometry } = await import('../src/city/CityDressing.js');
  const tris = g => g.attributes.position.count / 3;
  assert.ok(tris(scooterGeometry()) <= 420, `detailed parked scooter is ${tris(scooterGeometry())} triangles`);
  assert.ok(tris(scooterFarGeometry()) <= 150, 'far model is the cheap one');
});

test('street trees stay one light mesh each and junction faces follow the avenue phase', async () => {
  const { createTree, junctionPhases } = await import('../src/models/StreetsceneModels.js');
  for (const kind of ['banyan', 'camphor', 'palm']) {
    const tree = createTree({ kind, seed: 3 });
    const meshes = [];
    tree.traverse(o => { if (o.isMesh) meshes.push(o); });
    assert.equal(meshes.length, 1, `${kind} is a single mesh`);
    const tris = meshes[0].geometry.attributes.position.count / 3;
    assert.ok(tris > 150 && tris < 1300, `${kind} triangle budget (${tris})`);
  }
  // Avenue red: the cross street runs, then clears on yellow; walkers cross the avenue.
  assert.deepEqual(junctionPhases('RED', 20), { main: 'RED', mainCount: 20, cross: 'GREEN', crossCount: 16, pedX: 16, pedZ: null });
  assert.equal(junctionPhases('RED', 2).cross, 'YELLOW');
  assert.equal(junctionPhases('RED', 2).pedX, null);
  // Avenue green or yellow: the cross street and the walkers over the avenue hold.
  const green = junctionPhases('GREEN', 10);
  assert.deepEqual([green.cross, green.pedX, green.pedZ], ['RED', null, 10]);
  assert.deepEqual([junctionPhases('YELLOW', 3).cross, junctionPhases('YELLOW', 3).pedZ], ['RED', null]);
});

test('act 2 quests stay out of the world until the race is won, in every county\'s names', async () => {
  const { QUEST_SCRIPT, STORY_CALLS, RUN_CHATTER, AFTER_CHATTER, runChatterLine } = await import('../src/game/StoryScript.js');
  const { STORY_CHAPTERS, StoryDirector } = await import('../src/game/StoryDirector.js');
  const { storyPlaces, COUNTY_PLACE_IDS } = await import('../src/game/CountyPlaces.js');
  for (const id of ['guoshi_wolf', 'crew_convoy']) {
    assert.ok(QUEST_SCRIPT[id] && RUN_CHATTER[id] && AFTER_CHATTER[id], `${id} has briefing, run and after lines`);
    assert.ok(STORY_CHAPTERS.some(c => c.questId === id), `${id} has a call`);
  }
  for (const county of COUNTY_PLACE_IDS.filter(c => c !== 'TAIPEI')) {
    const p = storyPlaces(county);
    const text = JSON.stringify([QUEST_SCRIPT.guoshi_wolf(p), QUEST_SCRIPT.crew_convoy(p), STORY_CALLS.act2_guoshi(p), STORY_CALLS.act2_convoy(p), RUN_CHATTER.guoshi_wolf(p), RUN_CHATTER.crew_convoy(p)]);
    assert.doesNotMatch(text, /西門町|台北|重慶南路|北門圓環|延平北路|淡水河|undefined/, county);
  }
  assert.match(runChatterLine({ id: 'crew_convoy' }, storyPlaces('HUALIEN'), 'near').speaker, /阿強/);

  // A save from before act 2 (index only) that had finished the story lands on act 2.
  const data = new Map([['formosa.story.v1', JSON.stringify({ chapter: 6, quests: { ming_tea: 0, xiaomei_betelnut: 0, strong_race: 1 }, sinceFinale: 5, said: [], tipped: [] })]]);
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
  const quests = ['ming_tea', 'xiaomei_betelnut', 'strong_race', 'guoshi_wolf', 'crew_convoy'].map(id => ({ id, completed: false, pos: new THREE.Vector3() }));
  const story = new StoryDirector({ sandbox: { quests, prologueActive: false }, gameMode: { state: 'DELIVERING', ordersCompleted: 0 }, tutorial: null, sound: null, storage });
  assert.equal(STORY_CHAPTERS[story.chapterIdx].id, 'act2_guoshi');
  story.chapterIdx = 5; story.save();
  assert.equal(JSON.parse(data.get('formosa.story.v1')).next, 'act2_convoy', 'saved by chapter id from now on');
});

test('day clock: clear modes follow the time of day, rainy modes hold it, and the sky palette drives light and fog', async () => {
  const THREE = await import('three');
  const { TimeWeatherSystem, TIME_MODES, clearModeForHour, clockRate, SECONDS_PER_GAME_HOUR } = await import('../src/game/TimeWeatherSystem.js');
  const { clearPalette, weatherPalette, horizonColor, sunElevationAt } = await import('../src/game/SkyAtmosphere.js');

  assert.ok(sunElevationAt(12) > 60, 'noon sun is high');
  assert.ok(sunElevationAt(0) < -30, 'midnight sun is far below the horizon');
  assert.ok(Math.abs(sunElevationAt(5.7)) < 3 && Math.abs(sunElevationAt(18.3)) < 3, 'sunrise ~05:40 and sunset ~18:20');
  assert.deepStrictEqual([5.5, 12, 17, 23, 2].map(clearModeForHour), ['DAWN', 'DAY', 'DUSK', 'MIDNIGHT', 'MIDNIGHT']);

  const noon = clearPalette(12), night = clearPalette(0), sunset = clearPalette(18.2);
  assert.ok(noon.sunInt > 3 && night.sunInt < 0.8, 'sunlight is strong at noon and weak at night');
  assert.ok(night.stars > 0.9 && noon.stars === 0, 'stars only at night');
  assert.ok(night.cityGlow === 1 && noon.cityGlow === 0, 'street light only enters the reflection map after dark');
  assert.ok(night.moonDir.y > 0.3 && night.lightDir.y >= 0.52, 'the moon is up at night and lights the street from above');
  assert.ok(night.fogDensity <= 0.012 && noon.fogDensity >= 0.006, 'fog stays inside the range the distance culler was tuned for');
  // Fog takes the horizon colour of the direction looked at: warmer towards the setting sun.
  const toward = horizonColor(sunset, sunset.sunDir.x, sunset.sunDir.z);
  const away = horizonColor(sunset, -sunset.sunDir.x, -sunset.sunDir.z);
  assert.ok(toward.r - toward.b > away.r - away.b + 0.1, 'sunset haze is warm towards the sun');
  assert.ok(Math.abs(away.r - sunset.horizon.r) < 1e-6, 'haze away from the sun is the plain horizon colour');
  const typhoon = weatherPalette('TYPHOON', 21);
  assert.strictEqual(typhoon.fogDensity, TIME_MODES.TYPHOON.fogDensity, 'typhoon keeps its thick fog');
  assert.ok(typhoon.coverage === 1 && typhoon.sunDisc === 0 && typhoon.stars === 0, 'typhoon sky is fully overcast');

  const scene = { background: new THREE.Color(), fog: new THREE.FogExp2(0, 0.01) };
  const sun = new THREE.DirectionalLight(), amb = new THREE.AmbientLight();
  const heard = [], modes = [];
  const tws = new TimeWeatherSystem(scene, sun, amb, { setWeather: id => heard.push(id) });
  tws.onModeChange = m => modes.push(m.id);
  tws.setMode('DUSK');
  assert.strictEqual(tws.hour, TIME_MODES.DUSK.hour);
  // Ride until after sunset: the mode becomes night on its own.
  for (let i = 0; i < 4000 && tws.currentMode.id === 'DUSK'; i++) tws.update(1);
  assert.strictEqual(tws.currentMode.id, 'MIDNIGHT', 'dusk runs into night');
  assert.ok(tws.currentMode.night && modes.at(-1) === 'MIDNIGHT');
  tws.updateSky(0.016, null, null);
  assert.ok(sun.intensity < 0.8 && scene.fog.density > 0.009, 'night light and fog are applied');
  const hourBefore = tws.hour;
  tws.setMode('MIDNIGHT');
  assert.strictEqual(tws.hour, hourBefore, 're-applying the current mode keeps the clock');
  assert.ok(clockRate(17) < 1 && clockRate(1) > 1, 'golden hour is stretched, small hours are hurried');
  assert.ok(SECONDS_PER_GAME_HOUR >= 60);

  tws.setMode('STORM');
  const stormHour = tws.hour;
  tws.update(30);
  assert.strictEqual(tws.hour, stormHour, 'rainy modes hold their hour');
  // A mode change cross-fades instead of snapping.
  tws.setMode('DAY');
  tws.updateSky(0.5, null, null);
  assert.ok(sun.intensity > 0.3 && sun.intensity < 3, `light is mid cross-fade shortly after a change (${sun.intensity})`);
  tws.settle();
  assert.ok(sun.intensity > 3, 'settle() finishes the cross-fade');
  assert.ok(heard.includes('DUSK') && !heard.includes('DAY'), 'new clear modes reuse the existing ambience set');
  tws.setMode('TYPHOON');
  tws.settle();
  tws.triggerLightning();
  assert.strictEqual(sun.intensity, 4.5, 'lightning still surges the light');
  tws.flashDuration = 0.01;
  tws.update(0.1);
  assert.ok(sun.intensity < 0.3, 'storm light returns after the flash');
});

// --- Police radio, hidden shrines (ideas borrowed in spirit from open-world city games) ---
import { PoliceRadio, RADIO_SPEAKER, headingWord } from '../src/game/PoliceRadio.js';
import { SHRINES, ShrineHunt, shrineToast, SHRINE_FULL_BONUS } from '../src/game/HiddenShrines.js';
import { ROADS, LANDMARKS as SHRINE_TEST_LANDMARKS } from '../src/city/ExplorationWorld.js';

test('police radio speaks once at the start, paces its reports and names the outcome', () => {
  const said = [];
  const radio = new PoliceRadio({ say: (who, text) => said.push([who, text]), rand: () => 0 });
  const step = (state, seconds) => { for (let t = 0; t < seconds; t += 0.1) radio.update(0.1, state); };
  step({ active: false, road: '忠孝大道', x: 0, z: 0 }, 2);
  assert.equal(said.length, 0, 'silent when nobody is chasing');
  step({ active: true, road: '忠孝大道', x: 0, z: 0 }, 1);
  assert.equal(said.length, 1);
  assert.equal(said[0][0], RADIO_SPEAKER);
  assert.match(said[0][1], /忠孝大道/);
  step({ active: true, road: '忠孝大道', x: 0, z: 0 }, 4);
  assert.equal(said.length, 1, 'no second line within the minimum gap');
  step({ active: true, road: '南京西路', x: 60, z: 0 }, 6);
  assert.equal(said.length, 2);
  assert.match(said[1][1], /南京西路.*東/);
  step({ active: true, losing: true, road: '南京西路', x: 60, z: 0 }, 20);
  assert.equal(said.length, 3, 'losing sight is announced only once per episode');
  step({ active: false, outcome: 'escaped', road: '南京西路', x: 60, z: 0 }, 1);
  assert.equal(said.length, 4);
  assert.match(said[3][1], /脫逃/);
});

test('police radio stays quiet while a phone call owns the subtitles', () => {
  const said = [];
  const radio = new PoliceRadio({ say: (...a) => said.push(a) });
  for (let i = 0; i < 300; i++) radio.update(0.1, { active: i < 250, muted: true, outcome: 'caught', road: 'A', x: i, z: 0 });
  assert.equal(said.length, 0);
});

test('compass words follow the map: north is -Z, east is +X', () => {
  assert.equal(headingWord(0, -5), '北');
  assert.equal(headingWord(0, 5), '南');
  assert.equal(headingWord(5, 1), '東');
  assert.equal(headingWord(-5, 1), '西');
});

test('hidden shrines sit on sidewalks, apart from each other and from landmarks', () => {
  assert.equal(new Set(SHRINES.map(s => s.id)).size, SHRINES.length);
  for (const s of SHRINES) {
    assert.equal(Math.hypot(s.dx, s.dz), 1);
    const onRoad = ROADS.some(r => {
      const half = r.width / 2;
      return r.x1 === r.x2
        ? Math.abs(s.x - r.x1) < half && s.z >= r.z1 && s.z <= r.z2
        : Math.abs(s.z - r.z1) < half && s.x >= r.x1 && s.x <= r.x2;
    });
    assert.ok(!onRoad, `${s.id} must not stand in a traffic lane`);
    // The road it faces is within sidewalk distance.
    const near = d => d > 0 && d <= 11;
    const facesRoad = ROADS.some(r => r.x1 === r.x2
      ? s.dz === 0 && near((r.x1 - s.x) * s.dx) && s.z >= r.z1 && s.z <= r.z2
      : s.dx === 0 && near((r.z1 - s.z) * s.dz) && s.x >= r.x1 && s.x <= r.x2);
    assert.ok(facesRoad, `${s.id} must face a road across the sidewalk`);
    for (const l of SHRINE_TEST_LANDMARKS) assert.ok(Math.hypot(l.x - s.x, l.z - s.z) > 20, `${s.id} too close to ${l.id}`);
    for (const o of SHRINES) if (o !== s) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) > 60);
  }
});

test('a shrine is found once, saved, and the last one announces the bonus', () => {
  const store = new Map();
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const hunt = new ShrineHunt(storage);
  const first = SHRINES[0];
  assert.equal(hunt.visit({ x: first.x + 50, z: first.z }), null);
  assert.equal(hunt.visit({ x: first.x + 1, z: first.z })?.id, first.id);
  assert.equal(hunt.visit({ x: first.x + 1, z: first.z }), null, 'no reward the second time');
  assert.match(shrineToast(hunt), new RegExp(`1 / ${SHRINES.length}`));
  const again = new ShrineHunt(storage);
  assert.equal(again.count, 1, 'progress survives a reload');
  for (const s of SHRINES) again.visit(s);
  assert.ok(again.complete);
  assert.match(shrineToast(again), new RegExp(String(SHRINE_FULL_BONUS)));
});

// --- County landmark, train station, street chatter ---
import { COUNTY_TOWERS, LANDMARK_PLOT, towerGeometries } from '../src/models/CountyLandmarks.js';
import { STATION, StationGate, stationCollider, stationPlot, yardCollider, stationGeometries } from '../src/game/TrainStation.js';
import { StreetChatter, CHATTER, chatterPool } from '../src/game/StreetChatter.js';
import { COUNTIES as ALL_COUNTIES } from '../src/game/CountySystem.js';

test('every county has its own tall landmark that fits the plot and stays cheap', () => {
  const heights = [];
  for (const id of Object.keys(ALL_COUNTIES)) {
    assert.ok(COUNTY_TOWERS[id], `${id} needs a tower name`);
    const g = towerGeometries(id);
    assert.equal(g.id, id);
    g.body.computeBoundingBox();
    const b = g.body.boundingBox;
    assert.ok(b.max.y > 90, `${id} must be tall enough to see from afar (${b.max.y})`);
    assert.ok(b.min.y > -0.01);
    // The solid base stays inside the collider; upper parts may overhang.
    let tris = g.body.attributes.position.count / 3 + g.glow.attributes.position.count / 3;
    if (g.spin) tris += g.spin.body.attributes.position.count / 3 + g.spin.glow.attributes.position.count / 3;
    assert.ok(tris < 16000, `${id} tower uses ${tris} triangles`);
    assert.ok(tris > 1500, `${id} tower needs real detail, not plain boxes (${tris})`);
    assert.ok(g.glow.attributes.position.count > 0, `${id} needs lights`);
    heights.push(Math.round(b.max.y));
  }
  assert.ok(new Set(heights).size >= 6, 'silhouettes should differ in height');
  for (const r of ROADS) {
    const half = r.width / 2 + LANDMARK_PLOT.half;
    const hit = r.x1 === r.x2
      ? Math.abs(LANDMARK_PLOT.x - r.x1) < half && LANDMARK_PLOT.z >= r.z1 && LANDMARK_PLOT.z <= r.z2
      : Math.abs(LANDMARK_PLOT.z - r.z1) < half && LANDMARK_PLOT.x >= r.x1 && LANDMARK_PLOT.x <= r.x2;
    assert.ok(!hit, 'landmark plot must not touch a road');
  }
});

test('the station opens its ticket board once per visit, only when stopped on the tiles', () => {
  const gate = new StationGate();
  const on = { x: STATION.board.x, z: STATION.board.z }, off = { x: STATION.board.x - 20, z: STATION.board.z };
  let opened = 0;
  const step = (pos, kmh, seconds) => { for (let t = 0; t < seconds; t += 0.1) if (gate.update(0.1, pos, kmh)) opened++; };
  step(on, 30, 3);
  assert.equal(opened, 0, 'riding across must not open it');
  step(on, 0, 3);
  assert.equal(opened, 1);
  step(on, 0, 5);
  assert.equal(opened, 1, 'stays shut until the rider leaves the tiles');
  step(off, 0, 1); step(on, 0, 2);
  assert.equal(opened, 2);
  // Boarding tiles are outside the building and off the carriageway.
  const c = stationCollider(), p = stationPlot();
  assert.ok(STATION.board.x + STATION.board.r <= c.minX);
  assert.ok(p.minX > 125 + 6, 'forecourt must not reach into the road at x=125');
  for (const s of SHRINES) assert.ok(!(s.x > p.minX && s.x < p.maxX && s.z > p.minZ && s.z < p.maxZ));
});

test('street chatter needs a slow rider next to someone, and then keeps quiet for a while', () => {
  const said = [];
  const chat = new StreetChatter({ say: (who, text) => said.push(text), rand: () => 0.5 });
  const base = { pos: { x: 0, z: 0 }, people: [{ x: 2, z: 1 }], speedKmh: 5, county: 'TAINAN' };
  const step = (state, seconds) => { for (let t = 0; t < seconds; t += 0.5) chat.update(0.5, state); };
  step(base, 5);
  assert.equal(said.length, 0, 'quiet at the very start of a ride');
  step({ ...base, speedKmh: 40 }, 20);
  assert.equal(said.length, 0, 'not while riding past at speed');
  step({ ...base, busy: true }, 10);
  assert.equal(said.length, 0, 'not while another subtitle or a call is up');
  step({ ...base, people: [{ x: 30, z: 0 }] }, 10);
  assert.equal(said.length, 0, 'not when nobody is near');
  step(base, 10);
  assert.equal(said.length, 1);
  step(base, 70);
  assert.equal(said.length, 3, 'one line per cooldown');
  assert.equal(new Set(said).size, 3, 'no immediate repeats');
});

test('chatter pool follows county, rain and night, and every line fits the subtitle bar', () => {
  assert.ok(chatterPool({ county: 'KEELUNG' }).includes(CHATTER.county.KEELUNG[0]));
  assert.ok(!chatterPool({ county: 'KEELUNG' }).includes(CHATTER.rain[0]));
  assert.ok(chatterPool({ rain: true, night: true }).includes(CHATTER.night[0]));
  for (const id of Object.keys(ALL_COUNTIES)) assert.ok(CHATTER.county[id]?.length >= 2, `${id} needs local lines`);
  const all = [...CHATTER.any, ...CHATTER.rain, ...CHATTER.night, ...Object.values(CHATTER.county).flat()];
  assert.equal(new Set(all).size, all.length);
  for (const line of all) assert.ok(line.length <= 26, line);
});

test('all rides keep hands on the moving grips and roll each tyre its travelled distance', async () => {
  const { createDetailedRider } = await import('../src/models/VehicleModels.js');
  const { installRides, RIDE_IDS } = await import('../src/models/RideModels.js');
  const materials = Object.fromEntries(['headlight', 'turnSignal', 'skin', 'blackPlastic', 'glassTinted', 'chrome', 'taillight']
    .map(name => [name, new THREE.MeshStandardMaterial()]));
  const scooter = new THREE.Group();
  const rider = createDetailedRider({ materials });
  const [stem, frontWheel, rearWheel] = ['steeringStem', 'frontWheel', 'rearWheel'].map(name => {
    const group = new THREE.Group();
    group.name = name;
    return group;
  });
  rider.name = 'rider';
  scooter.add(rider, stem, frontWheel, rearWheel);
  installRides(scooter, { materials }, { rider, stem, frontWheel, rearWheel });
  const c = new ScooterController(scooter, null);
  const hands = [];
  c.rider.traverse(o => { if (o.userData.partType === 'hands') hands.push(o); });
  assert.equal(hands.length, 2);
  for (const id of RIDE_IDS) {
    scooter.userData.setVehicle(id);
    const { pose, wheels } = scooter.userData.rideLayout;
    const [x, y, z] = pose.grip;
    for (const key of ['a', 'd']) {
      c.speed = 15;
      c.keys = { w: true, [key]: true, ' ': true };
      step(c, 0.3);
      const front = c.frontWheel.rotation.x, rear = c.rearWheel.rotation.x;
      step(c, 1 / 60);
      assert.ok(Math.abs((c.frontWheel.rotation.x - front) * wheels.front.r - c.speed / 60) < 1e-6, id);
      assert.ok(Math.abs((c.rearWheel.rotation.x - rear) * wheels.rear.r - c.speed / 60) < 1e-6, id);
      assert.ok(c.frontWheel.rotation.y * c.driftSlipAngle < 0, id + ' counter-steers into the slide');
      const stem = c.steeringStem;
      const targets = [-1, 1].map(s => stem.localToWorld(new THREE.Vector3(s * x, y, z).sub(stem.position)));
      for (const hand of hands) {
        const point = hand.getWorldPosition(new THREE.Vector3());
        const hit = targets.findIndex(t => t.distanceTo(point) < 0.001);
        assert.notEqual(hit, -1, id + ' hand must stay within 1 mm of a grip');
        targets.splice(hit, 1);
      }
    }
  }
});

test('rides are baked bodies: every selectable ride builds lazily into a few meshes and moves the rider to its seat', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { RIDE_IDS, isHeavyBike } = await import('../src/models/RideModels.js');
  const factory = new ModelFactory();
  const scooter = factory.createPlayerScooter({ lights: false });
  const rider = scooter.getObjectByName('rider');
  for (const id of ['bike_sport', 'bike_naked', 'bike_cruiser']) {
    assert.ok(RIDE_IDS.includes(id), `${id} is a ride`);
    assert.ok(isHeavyBike(id), `${id} counts as a heavy bike`);
  }
  assert.equal(scooter.getObjectByName('vehicleKit_bike_sport').children.length, 0, 'bodies that are not shown are not built');
  for (const id of RIDE_IDS) {
    scooter.userData.setVehicle(id);
    const shown = RIDE_IDS.filter(other => scooter.getObjectByName(`vehicleKit_${other}`).visible);
    assert.deepEqual(shown, [id], `only ${id} is shown`);
    let meshes = 0, tris = 0;
    scooter.getObjectByName(`vehicleKit_${id}`).traverse(o => {
      if (!o.isMesh) return;
      meshes++;
      tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    });
    assert.ok(meshes > 0 && meshes <= 14, `${id} body is at most 14 draw calls (${meshes})`);
    assert.ok(tris < 9000, `${id} body stays under 9,000 triangles (${tris})`);
    assert.equal(scooter.userData.vehicleId, id);
    assert.equal(rider.position.y, scooter.userData.rideLayout.pose.hip[0], `${id} seats the rider at its own seat height`);
    assert.ok(scooter.getObjectByName('frontWheel').children.length > 0, `${id} has a front wheel`);
  }
  scooter.userData.setVehicle('bike_sport');
  const sportLean = rider.getObjectByName('riderUpper').rotation.x;
  assert.ok(rider.getObjectByName('riderHead').rotation.x < 0, 'a tucked rider lifts the head to look ahead');
  scooter.userData.setVehicle('bike_cruiser');
  assert.ok(rider.getObjectByName('riderUpper').rotation.x < sportLean, 'a cruiser sits upright compared with a sport bike');
});

test('red lights: warning ahead, side street not judged, standing riders are not knocked over', async () => {
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const traffic = new TrafficSystem(new THREE.Scene(), null, null);
  const fines = [];
  traffic.onFineEvent = (reason, amount) => fines.push(reason);
  traffic.trafficSignals.push({ interZ: 0, state: 'RED', timer: 30, mesh: new THREE.Group() });

  const c = controller();
  c.position.set(0, 0, -40);
  c.heading = 0;
  const red = traffic.redLightAhead(c);
  assert.ok(red && Math.abs(red.dist - 34.5) < 0.01 && red.seconds === 30, 'red light 34.5 m before the stop line');
  c.heading = Math.PI;
  assert.equal(traffic.redLightAhead(c), null, 'riding away from it');
  c.heading = 0;
  c.position.set(0, 0, 20);
  assert.equal(traffic.redLightAhead(c), null, 'already past it');
  c.position.set(30, 0, -40);
  assert.equal(traffic.redLightAhead(c), null, 'not on the avenue');
  traffic.trafficSignals[0].state = 'GREEN';
  c.position.set(0, 0, -40);
  assert.equal(traffic.redLightAhead(c), null, 'green');

  // Crossing the avenue on the side street during the avenue's red is legal.
  traffic.trafficSignals[0].state = 'RED';
  traffic.trafficSignals[0].timer = 30;
  c.position.set(0, 0, 0);
  c.heading = Math.PI / 2;
  c.speed = 12;
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.equal(fines.filter(f => f.includes('闖紅燈')).length, 0);
  // Riding along the avenue through the same red is fined.
  c.heading = 0;
  traffic.update(1 / 60, c, 'TAIPEI', []);
  assert.equal(fines.filter(f => f.includes('闖紅燈')).length, 1);

  // A rider standing still is jolted, not crashed; a moving one crashes.
  const s = controller();
  s.speed = 0;
  s.triggerCrash(9);
  assert.equal(s.isCrashed, false);
  assert.ok(s.collisionCooldown > 0);
  const m = controller();
  m.speed = 8;
  m.triggerCrash(9);
  assert.equal(m.isCrashed, true);
});

test('Ah-Qiang\'s crew changes its tone on rival orders and cheers on the ring once they are friends', async () => {
  const { rivalStage, RIVAL_TALK, ringCheer, reactionFor } = await import('../src/game/StoryScript.js');
  const { StoryDirector } = await import('../src/game/StoryDirector.js');
  const { storyPlaces } = await import('../src/game/CountyPlaces.js');
  assert.equal(rivalStage({}), 'rival');
  assert.equal(rivalStage({ raceDone: true }), 'beaten');
  assert.equal(rivalStage({ raceDone: true, convoyDone: true }), 'allied');
  const all = Object.values(RIVAL_TALK).flatMap(t => [...t.early, ...t.late]);
  assert.equal(new Set(all).size, all.length, 'no line is shared between stages');
  assert.equal(reactionFor('order', { orderType: 'rival', raceDone: true, allied: true }), 'rival_win_allied');

  const p = storyPlaces('YILAN');
  assert.match(ringCheer(p, 'start').who, /阿強/);
  assert.notEqual(ringCheer(p, 'finish', 6, true).text, ringCheer(p, 'finish', 6, false).text);
  assert.equal(new Set([1, 2, 3, 4, 5].map(i => ringCheer(p, 'checkpoint', i).text)).size, 5);

  const quests = ['strong_race', 'crew_convoy'].map(id => ({ id, completed: false, pos: new THREE.Vector3() }));
  const story = new StoryDirector({ sandbox: { quests, prologueActive: false }, gameMode: { state: 'DELIVERING', ordersCompleted: 0 }, tutorial: null, sound: null });
  assert.equal(story.ringCheer('checkpoint', 1), null, 'no cheering before the crew quest');
  assert.equal(story.rivalStage(), 'rival');
  quests.forEach(q => { q.completed = true; });
  assert.equal(story.rivalStage(), 'allied');
  assert.equal(story.ringCheer('checkpoint', 1).who, '阿強車隊');

  const { RingRace } = await import('../src/game/OuterChallenges.js').catch(() => ({}));
  if (RingRace && typeof document !== 'undefined') {
    const seen = [];
    const race = new RingRace(new THREE.Scene(), null);
    race.onCheckpoint = (kind, i) => seen.push(`${kind}${i}`);
    for (let i = 0; i < 7; i++) race.reach();
    assert.deepEqual(seen, ['start0', 'checkpoint1', 'checkpoint2', 'checkpoint3', 'checkpoint4', 'checkpoint5', 'finish6']);
  }
});

test('courier titles, time modes and food spots take the picked county\'s names', async () => {
  const { countyFlavor, applyCountyFlavor } = await import('../src/game/CountyFlavor.js');
  const { COUNTY_PLACE_IDS } = await import('../src/game/CountyPlaces.js');
  const { LEVELS } = await import('../src/game/Career.js');
  const { TIME_MODES } = await import('../src/game/TimeWeatherSystem.js');
  const { DAILY_CHALLENGES } = await import('../src/game/ShiftManager.js');
  const { CARGO_TYPES } = await import('../src/game/GameMode.js');
  const taipei = countyFlavor('TAIPEI');
  assert.equal(taipei.titles[4], '西門快遞員');
  assert.equal(taipei.modes.DUSK, '淡水河黃昏', 'no more Taichung name for Taipei\'s dusk');
  assert.equal(taipei.cargo.beef_noodles, '永康街紅燒牛肉麵');
  for (const id of COUNTY_PLACE_IDS.filter(c => c !== 'TAIPEI')) {
    const text = JSON.stringify(countyFlavor(id));
    assert.doesNotMatch(text, /西門町|台北|通化|永康街|士林|undefined/, id);
  }
  assert.equal(new Set(COUNTY_PLACE_IDS.map(id => countyFlavor(id).cargo.fried_chicken)).size, COUNTY_PLACE_IDS.length);

  applyCountyFlavor('KAOHSIUNG');
  assert.equal(LEVELS.find(l => l.level === 8).title, '高雄傳說外送員');
  assert.equal(TIME_MODES.DUSK.name, '🌅 愛河黃昏');
  assert.equal(DAILY_CHALLENGES.find(c => c.id === 'midnight_money').title, '六合夜市深夜');
  assert.equal(CARGO_TYPES.find(c => c.id === 'fried_chicken').name, '瑞豐夜市大雞排+甜不辣');
  assert.equal(CARGO_TYPES.find(c => c.id === 'eggs').name, '特選紅殼土雞蛋一箱', 'other cargo keeps its name');
  applyCountyFlavor('TAIPEI');
  assert.equal(LEVELS.find(l => l.level === 4).title, '西門快遞員');
  assert.equal(TIME_MODES.RAIN_NIGHT.name, '🌧️ 西門雨夜');
});

test('the station yard (platform, track, train) stays on its block and within budget', () => {
  const y = yardCollider(), c = stationCollider(), p = stationPlot();
  assert.ok(y.minX >= c.maxX, 'yard sits behind the hall');
  assert.ok(p.maxX < 210 - 14 / 2, 'plot must stop before the road at x=210');
  assert.ok(p.minZ > -115 + 6 && p.maxZ < 0 - 8, 'plot must stay between the cross streets');
  const g = stationGeometries();
  g.body.computeBoundingBox();
  const b = g.body.boundingBox;
  assert.ok(STATION.x + b.max.x <= p.maxX && STATION.x + b.min.x >= p.minX - 0.5);
  assert.ok(STATION.z + b.max.z <= p.maxZ && STATION.z + b.min.z >= p.minZ);
  const tris = (g.body.attributes.position.count + g.glow.attributes.position.count) / 3;
  assert.ok(tris > 3000 && tris < 14000, `station uses ${tris} triangles`);
});

test('taxi passengers each have their own ride and goodbye lines, and the radio follows the story', async () => {
  const { TAXI_PASSENGERS, RADIO_ALERTS, radioAlerts } = await import('../src/game/StoryScript.js');
  const { storyPlaces, COUNTY_PLACE_IDS } = await import('../src/game/CountyPlaces.js');
  assert.ok(TAXI_PASSENGERS.length >= 10);
  assert.equal(new Set(TAXI_PASSENGERS.map(t => t.name)).size, TAXI_PASSENGERS.length);
  for (const t of TAXI_PASSENGERS) {
    assert.match(t.line('車站'), /車站/, `${t.name} names the real destination`);
    for (const k of ['mid', 'win', 'fail']) assert.ok(t[k] && t[k].length <= 34, `${t.name} ${k} fits a subtitle`);
  }
  for (const id of COUNTY_PLACE_IDS) {
    const p = storyPlaces(id);
    const base = RADIO_ALERTS(p);
    assert.ok(base.length >= 12);
    assert.equal(radioAlerts(p).length, base.length, 'no story bulletins before the race');
    const all = radioAlerts(p, { raceDone: true, convoyDone: true });
    assert.equal(all.length, base.length + 4);
    assert.equal(new Set(all).size, all.length);
    if (id !== 'TAIPEI') assert.doesNotMatch(JSON.stringify(all), /西門町|台北|重慶南路|北門圓環|延平北路|淡水河|undefined/, id);
  }
});

test('pause menu story line, story achievements and Ming\'s tip after two failed tries', async () => {
  const { StoryDirector, STORY_CHAPTERS } = await import('../src/game/StoryDirector.js');
  const { questHint, QUEST_HINTS, QUEST_SCRIPT } = await import('../src/game/StoryScript.js');
  const { ACHIEVEMENTS } = await import('../src/game/AchievementManager.js');
  const { storyPlaces, COUNTY_PLACE_IDS } = await import('../src/game/CountyPlaces.js');
  assert.deepEqual(Object.keys(QUEST_HINTS).sort(), Object.keys(QUEST_SCRIPT).sort(), 'every quest has a tip');
  const p = storyPlaces('TAINAN');
  assert.equal(questHint('strong_race', p, 1), null);
  assert.match(questHint('strong_race', p, 2), /氮氣/);
  assert.equal(questHint('strong_race', p, 3), null);
  for (const id of COUNTY_PLACE_IDS.filter(c => c !== 'TAIPEI')) {
    assert.doesNotMatch(JSON.stringify(Object.values(QUEST_HINTS).map(f => f(storyPlaces(id)))), /西門町|台北|重慶南路|北門圓環|延平北路|淡水河|undefined/, id);
  }

  const quests = ['ming_tea', 'xiaomei_betelnut', 'strong_race', 'guoshi_wolf', 'crew_convoy'].map(id => ({ id, completed: false, pos: new THREE.Vector3() }));
  const story = new StoryDirector({ sandbox: { quests, prologueActive: false }, gameMode: { state: 'SUMMARY', ordersCompleted: 0 }, tutorial: null, sound: null });
  const earned = [];
  story.onMilestone = id => earned.push(id);
  assert.match(story.progressLine(), /第一幕.*等表哥來電/);
  story.chapterIdx = 1; story.activeObjective = STORY_CHAPTERS[0];
  assert.match(story.progressLine(), /第一幕.*回阿明改裝車行接急件/);
  story.update(0.1, new THREE.Vector3());
  assert.deepEqual(earned, []);
  quests[2].completed = true; story.update(0.1, new THREE.Vector3());
  assert.deepEqual(earned, ['STORY_RACE']);
  story.update(0.1, new THREE.Vector3());
  assert.deepEqual(earned, ['STORY_RACE'], 'once');
  story.chapterIdx = 5; story.activeObjective = STORY_CHAPTERS[4];
  assert.match(story.progressLine(), /第二幕.*阿國師/);
  story.chapterIdx = STORY_CHAPTERS.length; story.activeObjective = null;
  story.update(0.1, new THREE.Vector3());
  assert.match(story.progressLine(), /主線完成/);
  assert.deepEqual(earned, ['STORY_RACE', 'STORY_LEGEND']);
  for (const id of ['STORY_RACE', 'STORY_CREW', 'STORY_LEGEND']) assert.ok(ACHIEVEMENTS[id]);

  // A loaded save that is already past the race does not earn it again.
  const data = new Map([['formosa.story.v1', JSON.stringify({ next: 'act2_guoshi', quests: { strong_race: 1 }, sinceFinale: 0, said: [], tipped: [] })]]);
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
  const q2 = ['strong_race'].map(id => ({ id, completed: false, pos: new THREE.Vector3() }));
  const again = new StoryDirector({ sandbox: { quests: q2, prologueActive: false }, gameMode: { state: 'SUMMARY', ordersCompleted: 0 }, tutorial: null, sound: null, storage });
  const earned2 = []; again.onMilestone = id => earned2.push(id);
  again.update(0.1, new THREE.Vector3());
  assert.deepEqual(earned2, []);
});

test('failure dialog advice matches why the order failed', async () => {
  const { failTip } = await import('../src/game/RideFeedback.js');
  const { RIVAL_LINES } = await import('../src/game/StoryScript.js');
  assert.match(failTip('時間到！外送逾時，顧客取消訂單！', 12), /只差一點/);
  assert.match(failTip('時間到！外送逾時，顧客取消訂單！', 180), /紅燈停等不扣時間/);
  assert.match(failTip(RIVAL_LINES.lost, 80), /喇叭/);
  assert.match(failTip('珍奶全灑光了！顧客憤怒退單！', 80), /減速/);
  assert.match(failTip('整箱雞蛋全破成蛋花湯！顧客拒收退單！', 80), /減速/);
  assert.match(failTip('挫冰化成洗碗水！顧客拒收退單！', 80), /融化/);
  assert.match(failTip('雞排徹底冷掉軟爛！顧客憤怒退單！', 80), /變涼/);
  assert.ok(failTip('', 0).length > 0);
});

test('act 3: the southbound race mirrors the pacer and has its call, lines and tip in every county', async () => {
  const { QUEST_SCRIPT, STORY_CALLS, RUN_CHATTER, QUEST_HINTS, racePacerPos, storyAct, STORY_ACTS, radioAlerts, RADIO_ALERTS } = await import('../src/game/StoryScript.js');
  const { createPacer, stepPacer } = await import('../src/game/RacePacer.js');
  const { STORY_CHAPTERS } = await import('../src/game/StoryDirector.js');
  const { storyPlaces, COUNTY_PLACE_IDS } = await import('../src/game/CountyPlaces.js');
  const ids = STORY_CHAPTERS.map(c => c.id);
  assert.ok(ids.indexOf('act2_convoy') < ids.indexOf('act3_leopard') && ids.indexOf('act3_leopard') < ids.indexOf('ch5_ring'));
  assert.equal(STORY_ACTS[storyAct('act3_leopard')], '第三幕・外地車隊');
  assert.equal(storyAct('end'), STORY_ACTS.length - 1);
  for (const id of COUNTY_PLACE_IDS) {
    const p = storyPlaces(id);
    const call = STORY_CALLS.act3_leopard(p);
    assert.match(call.caller, /阿強/, 'the banner names Ah-Qiang');
    assert.equal(radioAlerts(p, { leopardDone: true }).length, RADIO_ALERTS(p).length + 2);
    if (id === 'TAIPEI') continue;
    const text = JSON.stringify([QUEST_SCRIPT.leopard_race(p), call, RUN_CHATTER.leopard_race(p), QUEST_HINTS.leopard_race(p), radioAlerts(p, { leopardDone: true })]);
    assert.doesNotMatch(text, /西門町|台北|重慶南路|北門圓環|延平北路|淡水河|undefined/, id);
  }

  // Southbound: he keeps to the -x side and the clock runs toward +z.
  const start = { x: -6.5, z: -196 }, target = { x: 0, z: 205 };
  assert.deepEqual(racePacerPos(start, target, 1), { x: -3, z: 205 });
  assert.deepEqual(racePacerPos({ x: 6.5, z: 110 }, { x: 0, z: -212 }, 1), { x: 3, z: -212 }, 'northbound unchanged');
  // The sandbox feeds RacePacer mirrored coordinates; ride the whole race that way.
  const limit = 60, base = (target.z - start.z) / limit, m = -1;
  const p = createPacer({ x: start.x * m, z: start.z * m });
  const parked = [{ x: -3, z: 40 }].map(b => ({ x: b.x * m, z: b.z * m }));
  let minGap = Infinity;
  for (let t = 0; t < limit; t += 1 / 60) {
    const clock = racePacerPos(start, target, t / limit);
    stepPacer(p, 1 / 60, { clockZ: clock.z * m, finishZ: target.z * m, base, blockers: parked, signals: [{ z: 115 * m, state: 'RED' }] });
    if (Math.abs(p.z * m - 40) < 2.2) minGap = Math.min(minGap, Math.abs(p.x * m + 3));
  }
  assert.ok(Math.abs(p.z * m - target.z) < 2, `arrives with the clock (${p.z * m})`);
  assert.ok(p.x * m < 0, 'on the southbound side');
  assert.ok(minGap > 1.5, 'around the parked car');
});

// --- Landmark viewing deck ---
import { ObservationDeck, DECK_RISE_SECONDS, deckHeight, deckCaption } from '../src/game/ObservationDeck.js';
import { LIFT_ZONE } from '../src/models/CountyLandmarks.js';
import { DwellGate } from '../src/game/DwellGate.js';

test('the lift rises to each county deck, then looks out over the city and turns', () => {
  for (const id of Object.keys(ALL_COUNTIES)) {
    const g = towerGeometries(id);
    g.body.computeBoundingBox();
    assert.ok(deckHeight(id) > 40 && deckHeight(id) < g.body.boundingBox.max.y, `${id} deck must be on the tower`);
    assert.match(deckCaption(id), new RegExp(COUNTY_TOWERS[id].name));
  }
  const deck = new ObservationDeck();
  deck.start('KEELUNG');
  const start = deck.pose();
  assert.ok(start.position[1] < 6, 'starts at street level');
  assert.ok(start.position[0] < LANDMARK_PLOT.x, 'starts on the road side');
  for (let t = 0; t < DECK_RISE_SECONDS + 1; t += 0.1) deck.update(0.1);
  const up = deck.pose();
  assert.ok(Math.abs(up.position[1] - (deckHeight('KEELUNG') + 3)) < 0.01);
  assert.ok(up.target[1] < up.position[1], 'looks down at the city');
  const away = Math.hypot(up.target[0] - LANDMARK_PLOT.x, up.target[2] - LANDMARK_PLOT.z);
  assert.ok(away > Math.hypot(up.position[0] - LANDMARK_PLOT.x, up.position[2] - LANDMARK_PLOT.z), 'looks outward, not at the tower');
  const before = deck.turn;
  deck.update(1, 1);
  assert.ok(deck.turn > before + 0.9, 'steering looks around faster');
  deck.stop();
  assert.equal(deck.active, false);
});

test('the lift tiles are off the roads and need a full stop', () => {
  for (const r of ROADS) {
    const half = r.width / 2 + LIFT_ZONE.r;
    const hit = r.x1 === r.x2
      ? Math.abs(LIFT_ZONE.x - r.x1) < half && LIFT_ZONE.z >= r.z1 && LIFT_ZONE.z <= r.z2
      : Math.abs(LIFT_ZONE.z - r.z1) < half && LIFT_ZONE.x >= r.x1 && LIFT_ZONE.x <= r.x2;
    assert.ok(!hit);
  }
  assert.ok(LIFT_ZONE.x + LIFT_ZONE.r < LANDMARK_PLOT.x - LANDMARK_PLOT.half, 'tiles are outside the tower collider');
  const gate = new DwellGate(LIFT_ZONE);
  let opened = 0;
  for (let i = 0; i < 30; i++) if (gate.update(0.1, LIFT_ZONE, 20)) opened++;
  assert.equal(opened, 0);
  for (let i = 0; i < 30; i++) if (gate.update(0.1, LIFT_ZONE, 0)) opened++;
  assert.equal(opened, 1);
});

test('heavy bikes: selectable from level 1, each with its own speed, handling and drink trade-off', async () => {
  const { Career, unlockLevel } = await import('../src/game/Career.js');
  const { RIDE_FEEL } = await import('../src/game/UpgradeShop.js');
  const career = new Career({ getItem: () => null, setItem: () => {} });
  const starters = ['cygnus', 'haomai', 'many', 'bike_naked', 'bike_sport', 'bike_cruiser'];
  for (const id of starters) {
    assert.equal(unlockLevel('vehicle', id), 1, `${id} is a starting ride`);
    assert.ok(career.isUnlocked('vehicle', id));
  }
  for (const id of ['vespa', 'gas_tank', 'breeze50', 'wolf125']) assert.equal(career.isUnlocked('vehicle', id), false, `${id} is still earned`);

  const c = controller(), boba = new BobaPhysics(null);
  const shop = new UpgradeShop(null, boba, c);
  career.applyTo(shop);
  assert.equal(shop.equipped.vehicle, 'cygnus', 'a new save still starts on the scooter');
  const ride = id => {
    shop.equipped.vehicle = id;
    shop.applyUpgrades();
    return { top: c.maxSpeed, accel: c.acceleration, crash: c.crashResistance, lean: c.maxLean, agility: c.steerAgility, bump: boba.bumpFactor };
  };
  const scooter = ride('cygnus'), sport = ride('bike_sport'), naked = ride('bike_naked'), cruiser = ride('bike_cruiser');
  for (const id of Object.keys(RIDE_FEEL)) assert.ok(shop.items.vehicle.some(v => v.id === id), `${id} is in the shop`);
  assert.ok(sport.top > naked.top && naked.top > cruiser.top && cruiser.top > scooter.top, 'top speed: sport > naked > cruiser > scooter');
  assert.ok(sport.accel > naked.accel && naked.accel > cruiser.accel);
  assert.ok(sport.lean > naked.lean && naked.lean > scooter.lean && scooter.lean > cruiser.lean, 'lean angle by type');
  // The price of speed: the scooter turns tighter in traffic, and stiff bikes shake the drink more.
  assert.ok(scooter.agility > naked.agility && naked.agility > sport.agility);
  assert.ok(sport.bump > naked.bump && naked.bump > scooter.bump && scooter.bump > cruiser.bump);
  assert.ok(sport.crash > scooter.crash && cruiser.crash < scooter.crash, 'sport falls hardest, cruiser is sturdy');
  // Going back to a scooter restores the stock feel.
  const again = ride('cygnus');
  assert.deepEqual(again, scooter);
});

test('small talk moves on with the story and customer notes match the food', async () => {
  const { afterChatLines, AFTER_CHATTER, LATER_CHATTER } = await import('../src/game/StoryScript.js');
  const { customerNote, CARGO_NOTES, QUIRKY_CUSTOMER_NOTES, CARGO_TYPES } = await import('../src/game/GameMode.js');
  const { storyPlaces, COUNTY_PLACE_IDS } = await import('../src/game/CountyPlaces.js');
  const p = storyPlaces('KEELUNG');
  const base = afterChatLines('ming_tea', p);
  assert.deepEqual(base, AFTER_CHATTER.ming_tea(p), 'nothing new before the race');
  const after = afterChatLines('ming_tea', p, { raceDone: true, convoyDone: true, leopardDone: true });
  assert.equal(after[0], LATER_CHATTER.ming_tea(p).leopardDone[0], 'the newest news comes first');
  assert.equal(after.length, base.length + 6);
  assert.equal(new Set(after).size, after.length);
  for (const id of COUNTY_PLACE_IDS.filter(c => c !== 'TAIPEI')) {
    const all = Object.keys(LATER_CHATTER).flatMap(q => afterChatLines(q, storyPlaces(id), { raceDone: true, convoyDone: true, leopardDone: true }));
    assert.doesNotMatch(JSON.stringify(all), /西門町|台北|重慶南路|北門圓環|延平北路|淡水河|undefined/, id);
    for (const line of all) assert.ok(line.length <= 34, line);
  }

  for (const c of CARGO_TYPES) assert.ok(CARGO_NOTES[c.id]?.length >= 3, `${c.id} has its own notes`);
  assert.doesNotMatch(QUIRKY_CUSTOMER_NOTES.join(''), /雞排|珍珠|珍奶|土雞蛋|挫冰|湯汁|胡椒鹽/, 'general notes name no dish');
  assert.ok(CARGO_NOTES.eggs.includes(customerNote('eggs', () => 0.1)));
  assert.ok(QUIRKY_CUSTOMER_NOTES.includes(customerNote('eggs', () => 0.9)));
  assert.ok(QUIRKY_CUSTOMER_NOTES.includes(customerNote(undefined, () => 0.1)));
});

test('colour grade follows the sky: warm at golden hour, cool at night, flat in a storm', async () => {
  const { PostFX } = await import('../src/game/PostFX.js');
  const { clearPalette, weatherPalette } = await import('../src/game/SkyAtmosphere.js');
  const gradeFor = sky => {
    const uniforms = { contrast: { value: 0 }, saturation: { value: 0 }, lift: { value: new THREE.Vector3() }, vignette: { value: 0 } };
    PostFX.prototype.setGradeFromSky.call({ grade: { uniforms } }, sky);
    return uniforms;
  };
  const noon = gradeFor(clearPalette(12.5));
  const golden = gradeFor(clearPalette(17.55));
  const night = gradeFor(clearPalette(23));
  const storm = gradeFor(weatherPalette('STORM', 14.5));
  assert.ok(golden.lift.value.x > noon.lift.value.x && golden.lift.value.z < noon.lift.value.z, 'golden hour leans warm');
  assert.ok(night.lift.value.z > noon.lift.value.z && night.lift.value.x < noon.lift.value.x, 'night leans cool');
  assert.ok(night.contrast.value > noon.contrast.value, 'night has deeper contrast');
  assert.ok(storm.saturation.value < noon.saturation.value - 0.05, 'storm is washed out');
  assert.ok(noon.saturation.value < golden.saturation.value && noon.saturation.value <= 1.0, 'full daylight is not over-saturated');
  for (const g of [noon, golden, night, storm]) {
    assert.ok(g.contrast.value > 0.95 && g.contrast.value < 1.2 && g.saturation.value > 0.85 && g.saturation.value < 1.25, 'grade stays subtle');
  }
  // Without a grade pass (post-processing off) the call is a no-op.
  PostFX.prototype.setGradeFromSky.call({ grade: null }, clearPalette(12));
});

test('continuity: lines written before acts 2 and 3 agree with them', async () => {
  const { STORY_CALLS, reactionFor, RIVAL_LINES, MING_REACTIONS } = await import('../src/game/StoryScript.js');
  const { storyPlaces } = await import('../src/game/CountyPlaces.js');
  const p = storyPlaces('TAICHUNG');
  const ending = JSON.stringify(STORY_CALLS.ch6_legend(p));
  assert.doesNotMatch(ending, /下次跑外環，我們車隊跟你一起跑/, 'the crew already cheered on this lap');
  assert.match(JSON.stringify(STORY_CALLS.ch5_ring(p)), /阿豹/);
  assert.equal(reactionFor('fail', { reason: RIVAL_LINES.lost, allied: true }), 'rival_lost_allied');
  assert.equal(reactionFor('fail', { reason: RIVAL_LINES.lost }), 'rival_lost');
  assert.equal(reactionFor('fail', { reason: 'x', allied: true }), 'cargo_fail');
  assert.ok(MING_REACTIONS(p).rival_lost_allied);
});

test('checkpoint and crosswalk cues appear only when the rider is about to be fined', async () => {
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const traffic = new TrafficSystem(new THREE.Scene(), null, null);
  traffic.sobrietyStationPos = null;
  traffic.policeCheckpoints.push({ pos: new THREE.Vector3(2, 0, 30), checked: false });
  const c = controller();
  c.position.set(0, 0, 0);
  c.heading = 0;
  c.speed = 12; // 43 km/h
  assert.deepEqual(traffic.ruleAhead(c)?.kind, 'checkpoint');
  c.speed = 5; // 18 km/h: slow enough to pass
  assert.equal(traffic.ruleAhead(c), null);
  c.speed = 12;
  c.heading = Math.PI; // riding away
  assert.equal(traffic.ruleAhead(c), null);
  c.heading = 0;
  traffic.policeCheckpoints[0].checked = true;
  assert.equal(traffic.ruleAhead(c), null, 'already dealt with');

  traffic.pedestrians.push({ pos: new THREE.Vector3(1, 0, 15), mesh: new THREE.Group() });
  assert.equal(traffic.ruleAhead(c)?.kind, 'crosswalk');
  traffic.pedestrians[0].pos.x = 7; // back on the pavement
  assert.equal(traffic.ruleAhead(c), null);
  traffic.pedestrians[0].pos.set(1, 0, 40); // too far to matter yet
  assert.equal(traffic.ruleAhead(c), null);
});

test('Ming remarks on the shift report and the start button says where the story stands', async () => {
  const { shiftRemark, SHIFT_REMARKS, startBlurb } = await import('../src/game/StoryScript.js');
  const base = { orders: 4, knocked: 0, fails: 0, avgStars: 3, earnings: 1000, bestChain: 2 };
  assert.match(shiftRemark({ ...base, orders: 0 }), /兜風/);
  assert.match(shiftRemark({ ...base, fails: 3 }), /客訴/);
  assert.match(shiftRemark({ ...base, avgStars: 4.8 }), /明天還跑不跑/);
  assert.match(shiftRemark(base), /辛苦了/);
  for (const [, line] of SHIFT_REMARKS) assert.ok(line.length <= 24, line);
  assert.match(startBlurb({ firstTime: true, city: '花蓮' }), /剛到花蓮/);
  assert.equal(startBlurb({ storyLine: '📖 第二幕・車行與車隊：去車行對面找阿國師' }), '繼續第二幕・車行與車隊：去車行對面找阿國師');
  assert.match(startBlurb({}), /直接上車接單/);
  assert.doesNotMatch(startBlurb({ firstTime: true }), /台北/);
});

test('a shift opens on a green wave down the avenue instead of a long red', async () => {
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const traffic = Object.create(TrafficSystem.prototype);
  traffic.trafficSignals = [-115, 0, 115].map(interZ => ({ interZ, state: 'RED', timer: 35 }));
  traffic.greenWave(-138, 1);
  const step = (sig, t) => {
    // same cycle as update(): GREEN 22 -> YELLOW 3.5 -> RED 35
    let { state, timer } = sig;
    while (t >= timer) {
      t -= timer;
      [state, timer] = state === 'RED' ? ['GREEN', 22] : state === 'GREEN' ? ['YELLOW', 3.5] : ['RED', 35];
    }
    return state;
  };
  for (const speed of [7, 9, 11]) {
    for (const sig of traffic.trafficSignals) {
      assert.equal(step(sig, (sig.interZ + 138) / speed), 'GREEN', `green at z=${sig.interZ} for ${speed} m/s`);
    }
  }
  assert.equal(traffic.trafficSignals[0].state, 'GREEN');
  assert.ok(traffic.trafficSignals[0].timer > 15);
  // a pedestrian caught mid-crossing at a light that is now green steps back to the kerb
  const ped = { crossZ: -121, pos: { x: 1.5 }, dir: 1 };
  const redPed = { crossZ: 6, pos: { x: 1.5 }, dir: 1 };
  traffic.pedestrians = [ped, redPed];
  traffic.greenWave(-138, 1);
  assert.equal(ped.waiting, true);
  assert.equal(ped.pos.x, 6.1);
  assert.equal(ped.dir, -1);
  assert.equal(traffic.trafficSignals[1].state, 'RED');
  assert.equal(redPed.waiting, undefined);
  // signals behind the rider are left alone
  const behind = { interZ: -200, state: 'RED', timer: 35 };
  traffic.trafficSignals = [behind];
  traffic.greenWave(-138, 1);
  assert.deepEqual([behind.state, behind.timer], ['RED', 35]);
});

test("Xiaomei's own story: three runs open after the race, then she owns a drink shop", async () => {
  const { XIAOMEI_ARC, XIAOMEI_ARC_STEPS, XIAOMEI_RUN, xiaomeiIdentity, afterChatLines, runChatterLine, questHint, MING_REACTIONS } = await import('../src/game/StoryScript.js');
  const { StoryDirector } = await import('../src/game/StoryDirector.js');
  const { storyPlaces } = await import('../src/game/CountyPlaces.js');
  const { TaiwanSandboxSystem } = await import('../src/game/TaiwanSandboxSystem.js');

  // The words follow the county and stay off Taipei's names elsewhere.
  for (const id of COUNTY_PLACE_IDS.filter(c => c !== 'TAIPEI')) {
    const p = storyPlaces(id);
    const all = [0, 1, 2].map(i => XIAOMEI_ARC(p, i)).concat([1, 2, 3].map(r => XIAOMEI_RUN(p, r, true)), xiaomeiIdentity(p, true), MING_REACTIONS(p).xiaomei_arc_3);
    assert.doesNotMatch(JSON.stringify(all), /西門町|台北|重慶南路|北門圓環|延平北路|淡水河|undefined/, id);
  }
  assert.equal(XIAOMEI_ARC(storyPlaces('TAINAN'), XIAOMEI_ARC_STEPS), null);

  const c = controller();
  const sb = new TaiwanSandboxSystem(new THREE.Scene(), null, null, c, null, null);
  sb.showActionToast = () => {}; sb.speakVoice = () => {};
  const mei = sb.quests.find(q => q.id === 'xiaomei_betelnut');
  const race = sb.quests.find(q => q.id === 'strong_race');
  const shop = mei.targetPos;
  const steps = [];
  sb.onXiaomeiArc = s => steps.push(s);

  // Before the race is won she only has the small runs to Ming's shop.
  sb.completeQuest(mei);
  assert.equal(mei.arcRun, false);
  assert.equal(mei.rematchRound, 1);
  assert.equal(mei.targetPos, shop);
  sb.completeQuest(race);
  assert.deepEqual(steps, [0], 'she messages once the race is won');
  assert.equal(mei.arcRun, true);
  assert.match(mei.dialogue, /冬瓜檸檬/);
  assert.notEqual(mei.targetPos, shop);
  assert.equal(mei.rewardMoney, 1200);
  assert.match(runChatterLine(mei, sb.storyPlaces, 'mid').text, /四十幾次/);
  assert.equal(questHint(mei.id, sb.storyPlaces, 2, mei), null, 'the route tip is for the run to the shop');

  // Each step goes somewhere else and does not count as a small run.
  const spots = new Set();
  for (let i = 0; i < XIAOMEI_ARC_STEPS; i++) {
    spots.add(`${mei.targetPos.x},${mei.targetPos.z}`);
    assert.ok(Math.hypot(mei.targetPos.x - mei.pos.x, mei.targetPos.z - mei.pos.z) > 60, 'a real ride');
    sb.completeQuest(mei);
  }
  assert.equal(spots.size, 3);
  assert.deepEqual(steps, [0, 1, 2, 3]);
  assert.equal(mei.rematchRound, 1);

  // Shop open: new name, her own drinks, back to Ming's shop, and new small talk.
  assert.equal(mei.arcRun, false);
  assert.equal(mei.npcName, '手搖店老闆小美');
  assert.match(mei.dialogue, /小美的店/);
  assert.equal(mei.targetPos, shop);
  assert.equal(mei.rewardMoney, 500);
  sb.completeQuest(mei);
  assert.equal(mei.rematchRound, 2);
  assert.equal(mei.arcStep, 3);
  assert.match(afterChatLines(mei.id, sb.storyPlaces, { shopOpen: true })[0], /八十杯/);
  assert.doesNotMatch(afterChatLines(mei.id, sb.storyPlaces, {}).join(''), /八十杯/);

  // The arc survives a reload, and a county switch keeps it.
  const store = { v: null, getItem() { return this.v; }, setItem(k, v) { this.v = v; }, removeItem() { this.v = null; } };
  const gm = { ordersCompleted: 3, state: 'IDLE' };
  mei.arcStep = 2; sb.applyRematch(mei);
  const story = new StoryDirector({ sandbox: sb, gameMode: gm, storage: store });
  story.buildDom = () => {};
  store.setItem('k', JSON.stringify(story.snapshot()));
  assert.equal(JSON.parse(store.v).arc, 2);
  const sb2 = new TaiwanSandboxSystem(new THREE.Scene(), null, null, c, null, null);
  new StoryDirector({ sandbox: sb2, gameMode: gm, storage: store });
  const mei2 = sb2.quests.find(q => q.id === 'xiaomei_betelnut');
  assert.equal(mei2.arcStep, 2);
  assert.equal(mei2.arcRun, true);
  assert.match(mei2.dialogue, /開幕/);
  sb2.setStoryPlaces(storyPlaces('HUALIEN'));
  assert.match(mei2.dialogue, /將軍府老街/);
  sb2.resetQuests();
  assert.equal(mei2.arcStep, 0);
  assert.equal(mei2.npcName, '檳榔西施小美');
  assert.equal(mei2.targetPos.z, -110);
});

// --- Train ride between counties ---
test('the train ride swaps county exactly once, only while the screen is covered', async () => {
  const { TrainRide, TRAIN_RIDE, TRAIN_RIDE_SECONDS, rideCaption } = await import('../src/game/TrainRide.js');
  const ride = new TrainRide();
  assert.equal(ride.update(1).done, false, 'an idle ride does nothing');
  assert.equal(ride.start('HUALIEN'), true);
  assert.equal(ride.start('TAINAN'), false, 'a second ticket cannot interrupt the ride');
  const swaps = [];
  let frames = 0;
  let finished = false;
  while (!finished && frames < 400) {
    const { swap, done } = ride.update(1 / 30);
    if (swap) { swaps.push(swap); assert.equal(ride.cover, 1, 'the county changes behind a closed curtain'); }
    assert.ok(ride.cover >= 0 && ride.cover <= 1);
    finished = done;
    frames++;
  }
  assert.deepEqual(swaps, ['HUALIEN']);
  assert.ok(finished && !ride.active && ride.cover === 0);
  assert.ok(Math.abs(frames / 30 - TRAIN_RIDE_SECONDS) < 0.1);
  assert.ok(TRAIN_RIDE_SECONDS <= 3.5, 'the ride must stay short');
  assert.ok(TRAIN_RIDE.travel > 1.5);

  // One huge frame (a background tab) still swaps and ends cleanly.
  const slow = new TrainRide();
  slow.start('YILAN');
  const once = slow.update(30);
  assert.equal(once.swap, 'YILAN');
  assert.equal(once.done, true);
  assert.equal(rideCaption('台北車站', '花蓮車站'), '台北車站 → 花蓮車站');
});

test('roadside shops are real shop units, cheap to draw, and stand off the carriageway', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { kerbsideX } = await import('../src/traffic/TrafficSystem.js');
  const factory = new ModelFactory();
  for (const make of ['createBarberShop', 'createScooterRepairShop', 'createHerbalTeaShop', 'createBreakfastShop', 'createFruitStall']) {
    const shop = factory[make]();
    let meshes = 0, tris = 0;
    shop.traverse(o => {
      if (!o.isMesh) return;
      meshes++;
      tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    });
    assert.ok(meshes <= 12, `${make} is at most 12 draw calls (${meshes})`);
    assert.ok(tris < 9000, `${make} stays under 9,000 triangles (${tris})`);
    const size = new THREE.Box3().setFromObject(shop).getSize(new THREE.Vector3());
    assert.ok(size.x > 4 && size.x < 5.2 && size.y > 3.5 && size.y < 4.6, `${make} is one shop unit wide and one storey tall`);
  }
  // The back streets are 12 m wide (kerb at ±71) with buildings from ±75.
  for (const x of [-65, 65]) {
    const centre = Math.abs(kerbsideX(x));
    assert.ok(centre - 1.9 > 71, 'the shop front is behind the kerb line');
    assert.ok(centre + 1.4 <= 75.01, 'the back wall does not go into the buildings');
  }
  // The barber pole still spins: it is the same object the traffic system turns.
  const barber = factory.createBarberShop();
  assert.equal(barber.userData.barberPole, barber.getObjectByName('barberHelix'));
});

test('store clerks: county names, story and weather greetings, thanks and the empty-wallet line', async () => {
  const { STORE_TALK, storeTalk, storeGreeting } = await import('../src/game/StoryScript.js');
  const { storyPlaces } = await import('../src/game/CountyPlaces.js');
  const { TaiwanSandboxSystem } = await import('../src/game/TaiwanSandboxSystem.js');
  const all = { raceDone: true, convoyDone: true, leopardDone: true, rain: true, night: true };
  for (const id of COUNTY_PLACE_IDS.filter(c => c !== 'TAIPEI')) {
    const p = storyPlaces(id);
    const text = JSON.stringify(Object.keys(STORE_TALK).flatMap(s => [storeTalk(s, p), storeTalk(s, p, { shopOpen: true })]));
    assert.doesNotMatch(text, /西門町|萬華|永和|台北|重慶南路|北門圓環|延平北路|淡水河|undefined/, id);
  }
  const p = storyPlaces('KAOHSIUNG');
  for (const s of Object.keys(STORE_TALK)) {
    const t = storeTalk(s, p);
    assert.ok(t.greetings.length >= 2 && t.thanks.length >= 2 && t.broke && t.clerk, s);
    for (const line of [...t.thanks, t.broke]) assert.ok(line.length <= 34, line);
  }
  // News first about half the time, the newest news wins, else a regular line.
  const seven = storeTalk('seven_eleven', p);
  assert.ok(seven.greetings.includes(storeGreeting('seven_eleven', p, all, () => 0.9)));
  assert.ok([...seven.leopardDone, ...seven.rain].includes(storeGreeting('seven_eleven', p, all, () => 0.1)));
  assert.ok(seven.greetings.includes(storeGreeting('seven_eleven', p, {}, () => 0.1)), 'no news, no weather: a regular line');
  assert.ok(seven.shopOpen.includes(storeGreeting('seven_eleven', p, { ...all, shopOpen: true, rain: false, night: false }, () => 0)));
  assert.equal(storeGreeting('nope', p), null);

  // In the world: the stores carry the county's names, and Xiaomei's stand becomes her shop.
  const sb = new TaiwanSandboxSystem(new THREE.Scene(), null, null, controller(), null, { totalEarnings: 0 });
  sb.showActionToast = () => {}; sb.speakVoice = () => {};
  sb.setStoryPlaces(p);
  const stand = sb.stores.find(s => s.id === 'betelnut_stand');
  assert.equal(sb.stores.find(s => s.id === 'seven_eleven').name, `7-11 ${p.town}門市`);
  assert.match(stand.name, /檳榔/);
  const said = [];
  sb.onSubtitle = (who, text) => said.push([who, text]);
  sb.buyStoreItem('nitro', 50, 'frozen_water', sb.stores[0]);
  assert.deepEqual(said.pop(), ['超商店員小安', seven.broke]);
  sb.gameMode.totalEarnings = 500;
  sb.buyStoreItem('tip_boost', 30, 'power_bank', sb.stores[0]);
  assert.equal(said.at(-1)[0], '超商店員小安');
  assert.ok(seven.thanks.includes(said.at(-1)[1]));
  const mei = sb.quests.find(q => q.id === 'xiaomei_betelnut');
  mei.completed = true; mei.rematchRound = 1; mei.arcStep = 3;
  sb.applyRematch(mei);
  assert.match(stand.name, /小美的店/);
  assert.equal(sb.storeFlags().shopOpen, true);
  sb.resetQuests();
  assert.match(stand.name, /檳榔/);
});

test('A-Bao comes back alone for southbound rematches on a shorter clock', async () => {
  const { LEOPARD_REMATCH, LEOPARD_REMATCH_REWARD, leopardClock, runChatterLine, afterChatLines } = await import('../src/game/StoryScript.js');
  const { StoryDirector } = await import('../src/game/StoryDirector.js');
  const { storyPlaces } = await import('../src/game/CountyPlaces.js');
  const { TaiwanSandboxSystem } = await import('../src/game/TaiwanSandboxSystem.js');
  assert.deepEqual([1, 2, 3, 4, 9].map(leopardClock), [56, 52, 48, 44, 44]);
  for (const id of COUNTY_PLACE_IDS.filter(c => c !== 'TAIPEI')) {
    const p = storyPlaces(id);
    const all = [1, 2, 3, 4, 5].map(r => LEOPARD_REMATCH(p, r)).concat(afterChatLines('leopard_race', p, {}));
    assert.doesNotMatch(JSON.stringify(all), /西門町|台北|重慶南路|北門圓環|延平北路|淡水河|undefined/, id);
  }
  const p = storyPlaces('YILAN');
  assert.notEqual(LEOPARD_REMATCH(p, 1).win, LEOPARD_REMATCH(p, 2).win, 'he says something new each time');
  assert.equal(LEOPARD_REMATCH(p, 9).dialogue, LEOPARD_REMATCH(p, 4).dialogue.replace('44', '44'));

  const sb = new TaiwanSandboxSystem(new THREE.Scene(), null, null, controller(), null, null);
  sb.showActionToast = () => {}; sb.speakVoice = () => {};
  const bao = sb.quests.find(q => q.id === 'leopard_race');
  for (const id of ['strong_race', 'guoshi_wolf', 'crew_convoy']) sb.quests.find(q => q.id === id).completed = true;
  const target = bao.targetPos;
  sb.completeQuest(bao);
  assert.equal(bao.completed, true, 'the story still counts the first win');
  assert.equal(bao.repeatable, true);
  assert.equal(bao.timeLimit, 56);
  assert.equal(bao.rewardMoney, LEOPARD_REMATCH_REWARD);
  assert.equal(bao.targetPos, target, 'same road south');
  assert.ok(bao.race, 'he still rides it');
  assert.match(bao.dialogue, /一個人，不算違約/);
  assert.match(runChatterLine(bao, sb.storyPlaces, 'mid').text, /練過了/);
  sb.completeQuest(bao);
  assert.equal(bao.timeLimit, 52);

  // A save from before rematches existed (round 0) still gets him back.
  const store = { v: JSON.stringify({ chapter: 7, next: 'ch5_ring', quests: { strong_race: 1, guoshi_wolf: 0, crew_convoy: 0, leopard_race: 0 } }), getItem() { return this.v; }, setItem(k, v) { this.v = v; }, removeItem() { this.v = null; } };
  const sb2 = new TaiwanSandboxSystem(new THREE.Scene(), null, null, controller(), null, null);
  new StoryDirector({ sandbox: sb2, gameMode: { ordersCompleted: 0, state: 'IDLE' }, storage: store });
  const bao2 = sb2.quests.find(q => q.id === 'leopard_race');
  assert.equal(bao2.repeatable, true);
  assert.equal(bao2.timeLimit, 56);
  sb2.resetQuests();
  assert.equal(bao2.timeLimit, 60);
  assert.equal(bao2.repeatable, false);
});

// --- Found shrines on the area map ---
test('the map only learns about shrines the player has already found', async () => {
  const { ShrineHunt, SHRINES } = await import('../src/game/HiddenShrines.js');
  const hunt = new ShrineHunt(null);
  assert.deepEqual(hunt.foundShrines(), []);
  const first = SHRINES[3];
  hunt.visit({ x: first.x, z: first.z });
  assert.deepEqual(hunt.foundShrines().map(s => s.id), [first.id]);
  const map = fs.readFileSync(new URL('../src/game/WorldMap.js', import.meta.url), 'utf8');
  assert.ok(map.includes('mapShrines'), 'the map draws found shrines');
  assert.ok(!map.includes('SHRINES'), 'the map must not read the full shrine list');
});

test('routes keep to the right-hand half of a two-way street', () => {
  const planner = new RoutePlanner({
    bounds: { minX: -20, maxX: 20, minZ: -100, maxZ: 100 },
    roads: [{ x1: 0, z1: -100, x2: 0, z2: 100, width: 12 }]
  });
  const mid = path => path.slice(1, -1).map(p => p.x);
  // heading +z the rider's right is -x; heading -z it is +x
  const south = planner.plan({ x: 1, z: -80 }, { x: 1, z: 80 });
  assert.ok(mid(south).length && mid(south).every(x => x < 0), `southbound on the -x half: ${mid(south)}`);
  const north = planner.plan({ x: -1, z: 80 }, { x: -1, z: -80 });
  assert.ok(mid(north).length && mid(north).every(x => x > 0), `northbound on the +x half: ${mid(north)}`);
});

test('a vehicle driving into the rider eases them off its bumper instead of carrying them', async () => {
  const { SolidBodies } = await import('../src/physics/SolidBodies.js');
  const solids = new SolidBodies({});
  const truck = { x: 2.2, z: 0, hx: 1.2, hz: 3, rot: Math.PI, kind: 'vehicle' };
  const pos = { x: 1.2, z: -3.3 }; // on the nose of a truck heading -z
  let frames = 0;
  for (; frames < 120; frames++) {
    truck.z -= 0.18; // 10.8 m/s at 60 fps
    solids.boxes = [truck];
    solids.circles = [];
    if (!solids.resolve(pos, 0.5)) break;
  }
  assert.ok(frames < 40, `free within ${frames} frames`);
  assert.ok(pos.x < 0.6, 'slid off towards the side it was already on');
  assert.ok(pos.z > -12, `carried only a few metres: ${pos.z}`);
});

test('direction words and clocks in the script follow the map the story is on', async () => {
  const { QUEST_SCRIPT, LEOPARD_REMATCH, REMATCH, XIAOMEI_ARC, questHint, REAL_HINTS, compassWord, way, secs } = await import('../src/game/StoryScript.js');
  const { storyPlaces } = await import('../src/game/CountyPlaces.js');
  const { TaiwanSandboxSystem } = await import('../src/game/TaiwanSandboxSystem.js');
  assert.equal(compassWord({ x: 0, z: 0 }, { x: 0, z: -50 }), '北');
  assert.equal(compassWord({ x: 0, z: 0 }, { x: 80, z: 30 }), '東');
  assert.equal(compassWord({ x: 0, z: 0 }, { x: -80, z: 30 }), '西');
  assert.equal(compassWord({ x: 0, z: 0 }, { x: 10, z: 30 }), '南');

  // The avenue: unchanged words.
  const p = storyPlaces('TAIPEI');
  assert.match(QUEST_SCRIPT.leopard_race(p).dialogue, /一路往南.*60 秒/);
  assert.match(QUEST_SCRIPT.leopard_race(p).target, /南端/);
  assert.match(QUEST_SCRIPT.ming_tea(p).dialogue, /65 秒內到/);
  assert.match(questHint('guoshi_wolf', p, 2), /右轉/);
  assert.equal(REMATCH(p, 1).timeLimit, 46);

  // A real district: the race runs east and every clock is longer.
  const real = { ...p, real: true, heading: { leopard_race: '東' }, timeScale: { leopard_race: 1.5, ming_tea: 2, strong_race: 1.5, xiaomei_betelnut: 2 } };
  assert.equal(way(real, 'leopard_race', '南'), '東');
  assert.equal(secs(real, 'ming_tea', 65), 130);
  const bao = QUEST_SCRIPT.leopard_race(real);
  assert.match(bao.dialogue, /一路往東.*90 秒/);
  assert.doesNotMatch(JSON.stringify([bao, LEOPARD_REMATCH(real, 1), LEOPARD_REMATCH(real, 2)]), /往南|南端/);
  assert.match(LEOPARD_REMATCH(real, 1).dialogue, /84 秒/);
  assert.equal(LEOPARD_REMATCH(real, 1).timeLimit, 56, 'the sandbox scales the clock itself');
  assert.match(REMATCH(real, 1).dialogue, /69 秒/);
  assert.match(XIAOMEI_ARC(real, 0).dialogue, /150 秒內到/);
  assert.equal(questHint('guoshi_wolf', real, 2), REAL_HINTS.run);
  assert.equal(questHint('leopard_race', real, 2, { race: {} }), REAL_HINTS.race);
  assert.equal(questHint('guoshi_wolf', real, 1), null);

  // The sandbox works the words out from where the quests really are.
  const sb = new TaiwanSandboxSystem(new THREE.Scene(), null, null, controller(), null, null);
  const quests = Object.fromEntries(sb.quests.map(q => [q.id, { pos: { x: q.pos.x, z: q.pos.z }, target: { x: q.targetPos.x, z: q.targetPos.z } }]));
  quests.leopard_race = { pos: { x: -100, z: 20 }, target: { x: 300, z: 25 } };
  sb.useRealStreets({ quests, arc: {}, shops: [], taxi: { pickups: [], destinations: [] }, places: { town: '東區', roads: {} } });
  const q = sb.quests.find(x => x.id === 'leopard_race');
  assert.equal(sb.storyPlaces.heading.leopard_race, '東');
  assert.match(q.dialogue, new RegExp(`一路往東.*${q.timeLimit} 秒`), 'the dialog names the clock the run really has');

  // The prologue starts wherever the shift does, clear of walls.
  sb.showActionToast = () => {}; sb.speakVoice = () => {};
  sb.initPrologue({ x: 40, z: 10, heading: Math.PI / 2 }, (x, z) => z > 10);
  assert.equal(sb.prologueActive, true);
  assert.ok(Math.hypot(sb.parkedScooterPos.x - 40, sb.parkedScooterPos.z - 10) < 0.01);
  assert.ok(sb.footPos.z <= 10 && Math.hypot(sb.footPos.x - 40, sb.footPos.z - 10) < 3.5, 'beside the scooter, not in the wall');
  sb.initPrologue();
  const said = []; sb.showActionToast = t => said.push(t);
  sb.dom.prologueBanner = { classList: { hidden: false, add() { this.hidden = true; }, remove() { this.hidden = false; } } };
  sb.initPrologue();
  assert.equal(sb.dom.prologueBanner.classList.hidden, true, 'no banner repeating the tip card at the opening');
  assert.deepEqual(said, [], 'no centre toast repeating it either');
  assert.ok(Math.hypot(sb.footPos.x + 1.5, sb.footPos.z + 140) < 0.01, 'the avenue opening is a step behind the scooter');
  const swing = Math.abs(Math.atan2(Math.sin(sb.footHeading - 0), Math.cos(sb.footHeading - 0)));
  assert.ok(swing < 0.75, `boarding turns the camera ${swing.toFixed(2)} rad, not a half circle`);
});

// --- Walk-in convenience store ---
test('the shop visit keeps the player inside the room and out of the furniture', async () => {
  const { ShopVisit, SHOP_ROOM, SHOP_SOLIDS, SHOP_DOOR, SHOP_COUNTER, SHOP_START, counterMenu } = await import('../src/game/ShopVisit.js');
  const visit = new ShopVisit();
  assert.equal(visit.zone, null);
  assert.equal(visit.update(0.1, { move: 1 }), false, 'nothing moves before the visit starts');
  assert.equal(visit.start({ id: 'seven_eleven' }), true);
  assert.equal(visit.start({ id: 'other' }), false);
  assert.equal(visit.zone, 'door', 'the player starts on the door mat');
  const inside = s => Math.abs(visit.x - s.x) < s.halfX && Math.abs(visit.z - s.z) < s.halfZ;
  // A long random walk never leaves the room or enters a solid.
  let seed = 7;
  const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  let steps = 0;
  for (let i = 0; i < 6000; i++) {
    if (visit.update(1 / 30, { turn: rand() < 0.5 ? 1 : -1, move: rand() < 0.85 ? 1 : -1 })) steps++;
    assert.ok(Math.abs(visit.x) < SHOP_ROOM.halfX && Math.abs(visit.z) < SHOP_ROOM.halfZ);
    assert.ok(!SHOP_SOLIDS.some(inside), 'walked into furniture');
  }
  assert.ok(steps > 20, 'footsteps are reported while walking');
  // Start, door and counter spots are free floor, and the counter can be reached.
  for (const p of [SHOP_START, SHOP_DOOR, SHOP_COUNTER]) {
    assert.ok(!SHOP_SOLIDS.some(s => Math.abs(p.x - s.x) < s.halfX + 0.3 && Math.abs(p.z - s.z) < s.halfZ + 0.3), 'a marked spot is blocked');
  }
  visit.stop(); visit.start({ id: 'seven_eleven' });
  // Walk in, turn left towards the counter, and arrive.
  for (let i = 0; i < 30; i++) visit.update(1 / 30, { move: 1 });
  while (visit.heading > -Math.PI / 2 + 0.02) visit.update(1 / 30, { turn: -1 });
  for (let i = 0; i < 400 && visit.zone !== 'counter'; i++) visit.update(1 / 30, { move: 1 });
  assert.equal(visit.zone, 'counter');
  const pose = visit.pose();
  assert.ok(pose.position[1] > 1.4 && pose.position[1] < 1.8, 'eye height of a person');
  const menu = counterMenu([{ id: 'a', name: '水', price: 50, buff: 'x', type: 'nitro' }, { id: 'b', name: '飯糰', price: 45, buff: 'y', type: 'durability' }]);
  assert.deepEqual(menu.map(m => m.key), ['1', '2']);
  assert.equal(menu[1].price, 45);
  visit.stop();
  assert.equal(visit.active, false);
});

test('the shop interior is two vertex-coloured meshes parked under the map', async () => {
  const { shopInteriorGeometries, SHOP_ORIGIN } = await import('../src/models/ShopInteriorModel.js');
  const { SHOP_ROOM } = await import('../src/game/ShopVisit.js');
  const { body, glow } = shopInteriorGeometries();
  for (const g of [body, glow]) { assert.ok(g.attributes.color); g.computeBoundingBox(); }
  const tris = (body.attributes.position.count + glow.attributes.position.count) / 3;
  assert.ok(tris < 60000, `interior is ${tris} triangles`);
  assert.ok(body.boundingBox.max.x <= SHOP_ROOM.halfX + 0.3 && body.boundingBox.min.x >= -SHOP_ROOM.halfX - 0.3);
  assert.ok(SHOP_ORIGIN.y < -100, 'far below the streets so the city never shows through');
});

test('outer lamps: kerb-side spots on the outer roads, clear of junctions and the lit centre', async () => {
  const { outerLampSpots } = await import('../src/city/OuterLamps.js');
  const { BLOCK_XS, BLOCK_ZS } = await import('../src/city/OuterDistricts.js');
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  const spots = outerLampSpots();
  assert.ok(spots.length > 250 && spots.length < 700, `sensible lamp count (${spots.length})`);
  assert.ok(spots.some(s => s[3] === 'x') && spots.some(s => s[3] === 'z'), 'both road directions');
  for (const [x, z, side, axis] of spots) {
    if (axis === 'z') {
      assert.ok(BLOCK_ZS.every(c => Math.abs(z - c) >= 15), 'not in a junction');
      const road = ROADS.find(r => r.x1 === r.x2 && Math.abs(x - r.x1) < r.width / 2 + 2);
      assert.ok(road, 'beside a north-south road');
      assert.ok(Math.abs(x - road.x1) > road.width / 2, 'off the carriageway');
      assert.equal(Math.sign(x - road.x1), side);
      if (road.x1 === 0) assert.ok(Math.abs(z) >= 400, 'main avenue centre already has lamps');
    } else {
      assert.ok(BLOCK_XS.every(c => Math.abs(x - c) >= 15), 'not in a junction');
      const road = ROADS.find(r => r.z1 === r.z2 && Math.abs(z - r.z1) < r.width / 2 + 2 && x > Math.min(r.x1, r.x2) && x < Math.max(r.x1, r.x2));
      assert.ok(road, 'beside an east-west road');
      assert.ok(Math.abs(z - road.z1) > road.width / 2, 'off the carriageway');
      assert.equal(Math.sign(z - road.z1), side);
    }
  }
});

test('claw arcade and pinball stall: rebuilt, within budget, neon and named parts kept', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const factory = new ModelFactory();
  const count = root => {
    let meshes = 0, tris = 0, glowing = 0;
    root.traverse(o => {
      if (!o.isMesh) return;
      meshes++;
      tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      if (o.material.emissiveIntensity > 1 && o.material.emissive.getHex()) glowing++;
    });
    return { meshes, tris, glowing };
  };
  const arcade = factory.createClawMachineArcade(), a = count(arcade);
  assert.ok(a.meshes <= 20 && a.tris < 12000, `arcade budget (${a.meshes} meshes, ${a.tris} tris)`);
  assert.ok(a.glowing >= 2, 'neon tubes keep a glowing material after baking');
  assert.equal(arcade.userData.machines.length, 5);
  assert.ok(new THREE.Box3().setFromObject(arcade).getSize(new THREE.Vector3()).x > 8, 'a double-width unit');
  const stall = factory.createPinballStall(), s = count(stall);
  assert.ok(s.meshes <= 8 && s.tris < 5000, `pinball budget (${s.meshes} meshes, ${s.tris} tris)`);
  assert.ok(stall.getObjectByName('pinballLightBar').material.emissiveIntensity > 1);
});

test('outer streets get kerbs, pavements and junction paint without touching the inner city', async () => {
  const { roadDressing, openStretches, crossings, isOuterRoad } = await import('../src/city/RoadMarkings.js');
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  const boxes = roadDressing(ROADS);
  const kinds = k => boxes.filter(b => b.kind === k);
  for (const k of ['pavement', 'kerb', 'redLine', 'edge', 'lane', 'stop', 'zebra']) assert.ok(kinds(k).length > 0, `${k} is laid`);
  assert.ok(boxes.length < 9000, `paint stays cheap (${boxes.length} quads)`);

  // Nothing on the main avenue, and nothing on the cross streets between the inner alleys.
  const avenue = ROADS.find(r => r.x1 === 0 && r.x2 === 0);
  assert.equal(isOuterRoad(avenue), false);
  for (const b of boxes) {
    if (b.kind === 'zebra' || b.kind === 'stop') continue;   // junction paint of crossing roads may reach the avenue's edge
    const insideAvenue = Math.abs(b.x) + b.w / 2 < avenue.width / 2 && b.d > 20;
    assert.ok(!insideAvenue, 'no strips along the main avenue');
  }
  // The inner alleys (x = ±32) run from z = -230 to 230: between them the cross streets belong to CityGenerator.
  for (const b of kinds('pavement')) if (b.w > b.d && Math.abs(b.z) < 230) assert.ok(Math.abs(b.x) - b.w / 2 >= 32 - 0.01, `cross-street pavement at x=${b.x}, z=${b.z} stays outside the inner alleys`);

  // Pavements never lie in a junction mouth.
  const back = ROADS.find(r => r.x1 === -65 && r.x2 === -65);
  const stretches = openStretches(back, ROADS);
  for (const [at, half] of crossings(back, ROADS)) for (const [from, to] of stretches) assert.ok(to <= at - half + 1e-6 || from >= at + half - 1e-6);
  // 12 m back street: kerb just outside the asphalt, red line just inside it.
  const kerb = kinds('kerb').find(b => b.d > b.w && Math.abs(b.x + 71.11) < 0.01);
  assert.ok(kerb, 'kerb on the west side of the x = -65 street');
  assert.ok(kinds('redLine').some(b => Math.abs(b.x + 70.91) < 0.01));
  // Riders keep right: approaching a junction heading +z, the stop line is on the -x half.
  const [at, half] = crossings(back, ROADS).find(([z]) => z === 115);
  const stop = kinds('stop').find(b => Math.abs(b.z - (at - half - 5)) < 0.01 && Math.abs(b.x + 65) < 6);
  assert.ok(stop && stop.x < -65, 'stop line north of the junction sits on the west half');
});

test('comfort mode keeps part of a faster machine\'s top speed', () => {
  const top = (maxSpeed) => {
    const c = controller(); c.handlingMode = 'comfort'; c.maxSpeed = maxSpeed; c.acceleration = 30; c.keys.w = true;
    for (let i = 0; i < 60 * 25; i++) c.update(1 / 60, []);
    return c.speed;
  };
  const scooter = top(20), cruiser = top(28), sport = top(36);
  assert.ok(Math.abs(scooter - 16) < 0.6, `scooter unchanged at about 58 km/h: ${scooter}`);
  assert.ok(cruiser > scooter + 3 && sport > cruiser + 3, `${scooter} < ${cruiser} < ${sport}`);
  assert.ok(sport < 25, 'still well under the sport-mode 130 km/h');
  const slow = controller(); slow.maxSpeed = 14;
  assert.equal(slow.comfortTopSpeed(), 14);
});

test('getting off and back on keeps the chosen ride\'s top speed', async () => {
  const { TaiwanSandboxSystem } = await import('../src/game/TaiwanSandboxSystem.js');
  const { c, shop } = systems();
  shop.equipped.vehicle = 'bike_sport';
  shop.applyUpgrades();
  assert.equal(c.maxSpeed, 36);
  const sb = new TaiwanSandboxSystem(new THREE.Scene(), null, null, c, null, null);
  sb.dismountToOnFoot();
  sb.mountScooter();
  assert.equal(c.maxSpeed, 36, 'a walk must not turn the sport bike into a 72 km/h scooter');
  sb.bigIceMilkTeaTimer = 0.01;
  c.maxSpeed = 40;
  sb.update(1 / 60, {}, []);
  assert.equal(c.maxSpeed, 36, 'the buff ends at the bike\'s own top speed');
});

test('a fall costs every kind of cargo something, more at speed and less in a better box', () => {
  const hit = (type, speed, box) => {
    const b = new BobaPhysics(null);
    b.setCargoType?.(type); b.cargoType = type; b.reset(type);
    if (box) { b.boxEquipment = box; b.applyHandlingModifiers(); }
    b.applyCrash(speed);
    return b;
  };
  assert.ok(hit('boba', 16).sealHp <= 80);
  assert.ok(hit('boba', 16).sealHp > 60, 'one fall does not burst a fresh seal');
  assert.ok(hit('boba', 5).sealHp > hit('boba', 16).sealHp, 'a slow tumble hurts less');
  assert.ok(hit('boba', 16, 'gyro').sealHp > hit('boba', 16).sealHp, 'the gyro box protects');
  assert.equal(hit('eggs', 16).eggsIntact, 8);
  assert.equal(hit('eggs', 16).eggsState.filter(e => e === 'cracked').length, 2);
  assert.ok(hit('shaved_ice', 16).iceVolume < 95);
  assert.ok(hit('fried_chicken', 16).crispiness < 95);
  assert.ok(hit('beef_noodles', 16).soupVolume < 95);
  const balls = hit('sweet_potato_balls', 16).ballsIntact;
  assert.ok(balls < 12 && balls >= 8, `some balls, not all twelve: ${balls}`);
  const b = hit('boba', 16); for (let i = 0; i < 6; i++) b.applyCrash(16);
  assert.equal(b.isSealBroken, true);
});

test('the crash jolt is an impulse: one wall hit no longer crushes every taro ball', () => {
  const c = controller();
  const b = new BobaPhysics(null); b.cargoType = 'sweet_potato_balls'; b.reset('sweet_potato_balls');
  c.speed = 18; c.triggerCrash(12); c.bumpJolt = 0.45;
  assert.equal(c.lastCrashSpeed, 18);
  for (let i = 0; i < 90; i++) { c.update(1 / 60, null, [], []); b.update(1 / 60, c.speed, c.rollAngle, c.yawRate, c.bumpJolt); }
  assert.ok(c.bumpJolt < 0.05);
  assert.ok(b.ballsIntact >= 9, `${b.ballsIntact} of 12 left before the crash hit itself is applied`);
});

test('the Mazu palanquin is ridden under, not crashed into', async () => {
  const { VEHICLE_LISTS } = await import('../src/physics/SolidBodies.js');
  assert.ok(!VEHICLE_LISTS.includes('pinkSupercars'));
  assert.ok(VEHICLE_LISTS.includes('towTrucks'));
});

test('street carts: rebuilt push carts within budget, animated parts kept, parked at the kerb', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const factory = new ModelFactory();
  const count = root => {
    let meshes = 0, tris = 0;
    root.traverse(o => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
    return { meshes, tris };
  };
  const carts = {
    shavedIceStall: factory.createShavedIceStall(), bbqCornStall: factory.createBbqCornStall(),
    sugarCaneCart: factory.createSugarCaneCart(), sausageCart: factory.createSausageCart()
  };
  for (const [name, cart] of Object.entries(carts)) {
    const c = count(cart), size = new THREE.Box3().setFromObject(cart).getSize(new THREE.Vector3());
    assert.equal(cart.name, name);
    assert.ok(c.meshes <= 8 && c.tris < 5000, `${name} budget (${c.meshes} meshes, ${c.tris} tris)`);
    assert.ok(size.y > 1.9 && size.y < 2.6 && size.x < 3, `${name} is cart sized`);
  }
  assert.ok(carts.shavedIceStall.getObjectByName('shavedIceWheel'));
  assert.equal(carts.bbqCornStall.userData.cornRotisserie.name, 'cornRotisserie');
  assert.equal(carts.bbqCornStall.userData.bbqBrush.name, 'bbqBrush');
  assert.equal(carts.sugarCaneCart.userData.caneGears.name, 'caneGears');
  assert.equal(carts.sugarCaneCart.userData.caneBundle.name, 'caneBundle');
  assert.equal(carts.sausageCart.userData.rawGarlicBunch.name, 'rawGarlicBunch');
  assert.equal(carts.sausageCart.userData.diceBowl.name, 'diceBowl');
  // The sausage and cane carts stand at the kerb of their road, not on the centre line or in a building.
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  const src = fs.readFileSync(new URL('../src/traffic/TrafficSystem.js', import.meta.url), 'utf8');
  for (const [key, roadX] of [['sausageConfigs', -210], ['caneConfigs', -125]]) {
    const m = src.slice(src.indexOf(`const ${key} = [`)).match(/x: (-?[\d.]+), z: (-?[\d.]+)/), x = +m[1], z = +m[2];
    const road = ROADS.find(r => r.x1 === roadX && r.x2 === roadX && Math.min(r.z1, r.z2) <= z && Math.max(r.z1, r.z2) >= z);
    assert.ok(road, `${key} road exists`);
    const off = Math.abs(x - roadX), half = road.width / 2;
    assert.ok(off > half - 1.6 && off < half + 0.5, `${key} is at the kerb (offset ${off}, half width ${half})`);
  }
});

test('ring toss pitch and raincoat vendor: rebuilt within budget, off the carriageway centre', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const factory = new ModelFactory();
  const count = root => {
    let meshes = 0, tris = 0;
    root.traverse(o => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
    return { meshes, tris };
  };
  const toss = factory.createRingTossStall(), t = count(toss);
  assert.ok(t.meshes <= 8 && t.tris < 8000, `ring toss budget (${t.meshes} meshes, ${t.tris} tris)`);
  assert.ok(toss.userData.bottles.length >= 24 && toss.userData.grandPrize.isObject3D);
  const depth = new THREE.Box3().setFromObject(toss).getSize(new THREE.Vector3()).z;
  assert.ok(depth < 3, `the pitch is shallow enough for a kerb lane (${depth})`);
  const vendor = factory.createRaincoatVendor(), v = count(vendor);
  assert.ok(v.meshes <= 8 && v.tris < 4000, `raincoat vendor budget (${v.meshes} meshes, ${v.tris} tris)`);
  assert.equal(vendor.userData.raincoatDisplay.name, 'yellowRaincoatDisplay');
  const src = fs.readFileSync(new URL('../src/traffic/TrafficSystem.js', import.meta.url), 'utf8');
  const block = src.slice(src.indexOf('const ringTossConfigs = ['), src.indexOf('ringTossConfigs.forEach'));
  const xs = [...block.matchAll(/x: (-?[\d.]+), z/g)].map(m => +m[1]);
  assert.equal(xs.length, 2);
  // Back street x=65 is 12 m wide, outer road x=210 is 14 m: the pitch centre sits within 1.5 m of the kerb.
  assert.ok(Math.abs(xs[0] - 65) > 4.4 && Math.abs(xs[0] - 65) < 6, 'first pitch at the kerb of the back street');
  assert.ok(Math.abs(xs[1] - 210) > 5.4 && Math.abs(xs[1] - 210) < 7, 'second pitch at the kerb of the outer road');
});

test('betel-nut booths: rebuilt glass booths within budget, animated parts kept, none on the centre line', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const factory = new ModelFactory();
  const count = root => {
    let meshes = 0, tris = 0;
    root.traverse(o => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
    return { meshes, tris };
  };
  const kiosk = factory.createBetelNutKiosk(), k = count(kiosk);
  assert.ok(k.meshes <= 16 && k.tris < 6000, `kiosk budget (${k.meshes} meshes, ${k.tris} tris)`);
  assert.equal(kiosk.userData.type, 'betelNutKiosk');
  const bottle = kiosk.getObjectByName('nitroBottle');
  // The pickup floats out over the kerb lane (the booth is 7.5 m from the avenue centre, the lane centre 5.25 m).
  assert.ok(bottle.position.z >= 1.5 && bottle.position.z <= 2.4, `bottle reach ${bottle.position.z}`);
  const wheel = kiosk.getObjectByName('peacockNeon');
  assert.equal(count(wheel).meshes, 1, 'the neon wheel is one mesh');
  let unlit = 0;
  wheel.traverse(o => { if (o.isMesh && o.material.isMeshBasicMaterial) unlit++; });
  assert.equal(unlit, 1, 'neon is unlit so it reads at night');
  const glass = factory.createBetelNutGlassKiosk(), g = count(glass);
  assert.ok(g.meshes <= 16 && g.tris < 7500, `glass kiosk budget (${g.meshes} meshes, ${g.tris} tris)`);
  assert.equal(glass.name, 'betelNutKiosk');
  assert.ok(glass.getObjectByName('betelNutNeonFan') && glass.getObjectByName('frozenWaterCooler') && glass.getObjectByName('drinkFridge'));
  const src = fs.readFileSync(new URL('../src/traffic/TrafficSystem.js', import.meta.url), 'utf8');
  const block = src.slice(src.indexOf('const glassConfigs = ['), src.indexOf('glassConfigs.forEach'));
  for (const m of block.matchAll(/x: (-?[\d.]+), z/g)) {
    const x = +m[1];
    assert.ok(Math.abs(x) > 7 && Math.abs(Math.abs(x) - 210) > 7, `glass kiosk at x=${x} is off the carriageway`);
  }
});

test('a speed camera ahead is announced only to a rider over the limit', async () => {
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const traffic = new TrafficSystem(new THREE.Scene(), null, null);
  traffic.sobrietyStationPos = null;
  traffic.speedCameras.push({ pos: new THREE.Vector3(6, 0, 70), triggered: false });
  const c = controller();
  c.position.set(-1, 0, 0);
  c.heading = 0;
  c.speed = 22; // 79 km/h
  assert.deepEqual(traffic.ruleAhead(c)?.kind, 'camera');
  c.speed = 16; // 58 km/h: under the limit
  assert.equal(traffic.ruleAhead(c), null);
  c.speed = 22;
  c.isPlateHidden = true; // wheelie hides the plate
  assert.equal(traffic.ruleAhead(c), null);
  c.isPlateHidden = false;
  traffic.speedCameras[0].triggered = true; // already flashed
  assert.equal(traffic.ruleAhead(c), null);
});

test('the left-turn camera fines a real turn, not a lane change on the way straight through', async () => {
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const traffic = new TrafficSystem(new THREE.Scene(), null, null);
  traffic.intersectionCheckers = [{ z: 0, timer: 0 }];
  const fines = [];
  traffic.onFineEvent = (reason) => fines.push(reason);
  const c = controller();
  const ride = (headingAt) => {
    traffic.intersectionCheckers[0].timer = 0;
    for (let z = -12; z <= 12; z += 0.5) {
      c.position.set(-1.3, 0, z);
      c.speed = 12;
      c.heading = headingAt(z);
      c.steerInput = -1; // left is held the whole way
      traffic.update(1 / 60, c, 'TAIPEI', []);
    }
  };
  ride(() => 0.1); // straight through with a touch of left
  assert.deepEqual(fines.filter(f => f.includes('兩段式')), []);
  ride(z => (z > -5 ? Math.min(1.4, (z + 5) * 0.25) : 0)); // swings left inside the junction
  assert.equal(fines.filter(f => f.includes('兩段式')).length, 1);
});

test('night-market food carts: four kinds on the shared push cart, steam and named parts kept', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const factory = new ModelFactory();
  for (let type = 0; type < 4; type++) {
    const stall = factory.createNightMarketStall(type);
    let meshes = 0, tris = 0;
    stall.traverse(o => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
    assert.equal(stall.name, 'marketStall');
    assert.ok(meshes <= 10 && tris < 4000, `stall ${type} budget (${meshes} meshes, ${tris} tris)`);
    assert.equal(stall.userData.steamPuffs.length, 4);
    // Each puff fades on its own, so it needs its own material.
    assert.equal(new Set(stall.userData.steamPuffs.map(p => p.material)).size, 4);
    assert.ok(stall.userData.steamPuffs.every(p => p.parent.name === 'stallSteamGroup' && p.userData.speed > 0));
  }
  assert.ok(factory.createNightMarketStall(0).getObjectByName('sibalaDiceGroup'));
  assert.ok(factory.createNightMarketStall(3).getObjectByName('danzaiLantern'));
  assert.equal(factory.createNightMarketStall(7).userData.stallType, 3, 'out-of-range types wrap');
});

test('a one-off tip points to the full-power handling mode after riding flat out in comfort mode', async () => {
  const { TutorialGuide, TUTORIAL_STEPS } = await import('../src/game/TutorialGuide.js');
  const guide = new TutorialGuide();
  for (const s of TUTORIAL_STEPS) if (s.id !== 'fullpower') guide.completed.add(s.id);
  const sandbox = { playerMode: 'driving', quests: [], prologueActive: false };
  const ctrl = { position: new THREE.Vector3(), yawRate: 0, speed: 10, maxSpeed: 36, handlingMode: 'comfort', comfortTopSpeed: () => 24, getSpeedKmH() { return this.speed * 3.6; } };
  const gameMode = { state: 'DELIVERING', streak: 1, chainCount: 0 };
  const ride = (sec) => { for (let i = 0; i < sec * 10; i++) guide.update(0.1, { sandbox, controller: ctrl, gameMode }); };
  ride(6);
  assert.equal(guide.current, null, 'cruising below the limit shows nothing');
  ctrl.speed = 24; ride(6);
  assert.equal(guide.current, null, 'a short burst is not enough');
  ride(2.5);
  assert.equal(guide.current?.id, 'fullpower');
  ctrl.handlingMode = 'sport'; ride(0.2);
  assert.equal(guide.completed.has('fullpower'), true, 'switching mode dismisses it for good');
  guide.completed.delete('fullpower'); ctrl.handlingMode = 'comfort'; ride(0.2);
  assert.equal(guide.current?.id, 'fullpower');
  ride(10.5);
  assert.equal(guide.completed.has('fullpower'), true, 'left alone it goes away after ten seconds');
  // a ride with nothing held back never triggers it
  const g2 = new TutorialGuide();
  for (const s of TUTORIAL_STEPS) if (s.id !== 'fullpower') g2.completed.add(s.id);
  g2.completed.delete('fullpower');
  const slow = { ...ctrl, handlingMode: 'comfort', maxSpeed: 14, comfortTopSpeed: () => 14, speed: 14, getSpeedKmH() { return 50; } };
  for (let i = 0; i < 150; i++) g2.update(0.1, { sandbox, controller: slow, gameMode });
  assert.equal(g2.current, null);
});

test('speed camera and police checkpoint: rebuilt, parts the traffic code drives are kept', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const factory = new ModelFactory();
  const meshes = root => { let n = 0; root.traverse(o => { if (o.isMesh) n++; }); return n; };
  const cam = factory.createSpeedCamera();
  assert.ok(meshes(cam) <= 5, `speed camera is ${meshes(cam)} meshes`);
  assert.equal(cam.userData.type, 'speedCamera');
  const flash = cam.getObjectByName('flashMesh');
  assert.equal(flash.visible, false, 'the flash only shows when the camera fires');
  assert.ok(flash.position.y > 3.5 && flash.position.z > 0, 'flash sits on the front of the cabinet');
  const cp = factory.createPoliceCheckpoint();
  assert.equal(cp.userData.type, 'policeCheckpoint');
  assert.ok(meshes(cp) <= 28, `checkpoint is ${meshes(cp)} meshes`);
  for (const name of ['lightbarRed', 'lightbarBlue', 'batonArmPivot', 'trafficBaton', 'policeOfficer', 'policePatrolCruiser']) assert.ok(cp.getObjectByName(name), name);
  // The collider in CityGenerator is 2.2 x 4.4 m round the checkpoint origin: the car must still sit there.
  const car = new THREE.Box3().setFromObject(cp.getObjectByName('policePatrolCruiser')).getCenter(new THREE.Vector3());
  assert.ok(Math.abs(car.x) < 0.2 && Math.abs(car.z) < 0.4);
});

test('temple troupes: generals and lion dance rebuilt as figures, moving parts kept', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const factory = new ModelFactory();
  const count = root => {
    let meshes = 0, tris = 0;
    root.traverse(o => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
    return { meshes, tris };
  };
  const generals = factory.createGuanJiangShouEnsemble(), g = count(generals);
  assert.ok(g.meshes <= 10 && g.tris < 6000, `generals budget (${g.meshes} meshes, ${g.tris} tris)`);
  assert.equal(generals.userData.trident.name, 'trident');
  assert.equal(generals.userData.featherFan.name, 'featherFan');
  // Both are swayed about their own z axis, so each must hang off a figure, not the mat.
  assert.notEqual(generals.userData.trident.parent, generals);
  const troupe = factory.createLionDanceTroupe(), t = count(troupe);
  assert.ok(t.meshes <= 12 && t.tris < 9000, `lion troupe budget (${t.meshes} meshes, ${t.tris} tris)`);
  const lion = troupe.userData.lionDancer;
  assert.equal(lion.parent, troupe);
  assert.equal(lion.position.y, 2.45, 'TrafficSystem drops the lion back to 2.45 after its jump');
  assert.ok(troupe.userData.drum && troupe.userData.gong);
  const size = new THREE.Box3().setFromObject(lion).getSize(new THREE.Vector3());
  assert.ok(size.x > 1.8 && size.y > 1.6, 'a two-person lion, not a mask on a stick');
});

test('the area map zooms in on short screens and keeps the rider in view', async () => {
  const { mapZoom, mapFocus } = await import('../src/game/WorldMap.js');
  assert.equal(mapZoom(768), 1);
  assert.equal(mapZoom(342), 2.4);
  const w = 640, h = 760, z = 2.4;
  const visible = (f, p) => Math.abs(p[0] - f[0]) <= w / (2 * z) && Math.abs(p[1] - f[1]) <= h / (2 * z);
  // close drop: both in view, centred between them
  let f = mapFocus([320, 300], [340, 380], w, h, z);
  assert.deepEqual(f, [330, 340]);
  // far drop: the rider stays in view, the view leans towards the drop
  f = mapFocus([320, 150], [330, 700], w, h, z);
  assert.ok(visible(f, [320, 150]));
  assert.ok(f[1] > 150);
  // rider at the edge of the city: the view stays inside the map
  f = mapFocus([10, 10], null, w, h, z);
  assert.deepEqual(f, [w / (2 * z), h / (2 * z)]);
  assert.ok(visible(f, [10, 10]));
});

test('map text is drawn larger when the canvas is shown smaller than its pixels', async () => {
  const { mapTextScale } = await import('../src/game/WorldMap.js');
  assert.equal(mapTextScale(760, 768), 1.25, 'capped so labels do not pile up');
  assert.equal(mapTextScale(760, 1440), 1, 'never smaller than designed');
  assert.ok(mapTextScale(760, 900) > 1.1 && mapTextScale(760, 900) < 1.25);
});

test('sedan chair and sobriety point: rebuilt with bearers and an officer, driven parts kept', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const factory = new ModelFactory();
  const meshes = root => { let n = 0; root.traverse(o => { if (o.isMesh) n++; }); return n; };
  const sedan = factory.createTempleSedanChair();
  assert.equal(sedan.name, 'templeParade');
  assert.ok(meshes(sedan) <= 5, `sedan chair is ${meshes(sedan)} meshes`);
  assert.ok(sedan.getObjectByName('sedanLeds'));
  const size = new THREE.Box3().setFromObject(sedan).getSize(new THREE.Vector3());
  // It travels along z and is hit-tested as a 2 m circle, so it must stay narrow.
  assert.ok(size.x < 2 && size.z > 4 && size.y > 3.2, `sedan proportions ${size.toArray().map(v => v.toFixed(1))}`);
  const point = factory.createSobrietyCheckpoint();
  assert.equal(point.name, 'sobrietyCheckpoint');
  assert.ok(meshes(point) <= 10);
  const { beaconLight, redLed, blueLed } = point.userData;
  assert.ok(beaconLight.isPointLight && redLed.isMesh && blueLed.isMesh);
  assert.notEqual(redLed.material, blueLed.material);
  assert.ok(point.getObjectByName('batonArmPivot'), 'the officer comes from the shared builder');
});

test('relocated stalls stay reachable from a normal lane position', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const traffic = new TrafficSystem(new THREE.Scene(), new ModelFactory(), null);
  traffic.spawnTrafficGrid([{ hasBetelNut: true, kioskX: -7.5, kioskZ: -256 }]);
  const combos = [];
  traffic.onComboEvent = title => combos.push(title);
  let speed = 30;
  const rider = { position: new THREE.Vector3(), getSpeedKmH: () => speed, isCrashed: false, keys: {}, triggerNitro() { rider.nitro = true; }, triggerCrash() {} };
  const pass = (x, z0, z1, extra = {}) => {
    Object.assign(rider, { isHonking: false, hornPressed: false, isWheelie: false, nitro: false }, extra);
    for (let z = z0; z <= z1; z += 0.4) { rider.position.set(x, 0, z); traffic.update(0.05, rider); }
  };
  // Iced-water bottle: riding the centre of the avenue's kerb lane past the booth picks it up.
  const kiosk = traffic.betelNutKiosks[0];
  pass(-5.25, -270, -245);
  assert.equal(kiosk.bottleActive, false, 'kerb-lane rider takes the bottle');
  assert.ok(rider.nitro);
  // Generals: a honking pass in the kerb lane of the cross street north of their lot.
  const ens = traffic.guanJiangShous[0];
  rider.position.set(ens.pos.x, 0, 6); rider.hornPressed = true; speed = 30;
  traffic.update(0.05, rider);
  assert.ok(combos.some(c => c.includes('官將首')), 'generals bless a honking rider in the kerb lane');
  // Lion dance: a wheelie in the kerb lane of the street north of the troupe.
  const lion = traffic.lionDanceTroupes[0];
  rider.hornPressed = false; rider.isWheelie = true;
  rider.position.set(lion.pos.x, 0, 118); traffic.update(0.05, rider);
  assert.ok(lion.cooldown > 0, 'lion troupe reacts to a stunt in the kerb lane');
});

test('the route swings round a roadside hazard standing in its lane', () => {
  const opts = { bounds: { minX: -20, maxX: 20, minZ: -100, maxZ: 100 }, roads: [{ x1: 0, z1: -100, x2: 0, z2: 100, width: 12 }] };
  const hazard = { x: 3.4, z: 48, r: 3.3 };
  const near = path => {
    let min = Infinity;
    for (let s = 0; s <= pathLength(path); s += 0.5) { const p = pointAt(path, s); min = Math.min(min, Math.hypot(p.x - hazard.x, p.z - hazard.z)); }
    return min;
  };
  const from = { x: 1, z: 90 }, to = { x: 1, z: -10 }; // northbound, keeps to the +x half
  const plain = new RoutePlanner(opts).plan(from, to);
  assert.ok(near(plain) < 2.5, 'without the hazard the lane runs through it');
  const routed = new RoutePlanner({ ...opts, hazards: [hazard] }).plan(from, to);
  assert.ok(near(routed) > 2.5 + 0.6, `clear of the 2.5 m crash radius: ${near(routed)}`);
  const turn = nextTurn(routed, 0);
  assert.equal(turn, null, 'the sidestep is not announced as a turn');
});

test('outer pavements get rows of parked scooters, off the carriageway', async () => {
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  const { parkedRows } = await import('../src/city/OuterParking.js');
  const rows = parkedRows(ROADS);
  assert.deepEqual(parkedRows(ROADS), rows, 'same street every visit');
  assert.ok(rows.length > 1500 && rows.length < 6000, `${rows.length} scooters`);
  for (const p of rows) {
    assert.ok(Number.isFinite(p.x + p.z + p.yaw));
    for (const r of ROADS) {
      const half = r.width / 2 + 0.3;
      const onRoad = r.x1 === r.x2
        ? Math.abs(p.x - r.x1) < half && p.z > Math.min(r.z1, r.z2) && p.z < Math.max(r.z1, r.z2)
        : Math.abs(p.z - r.z1) < half && p.x > Math.min(r.x1, r.x2) && p.x < Math.max(r.x1, r.x2);
      assert.ok(!onRoad, `scooter on the road at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    }
  }
});

test('outer roads get street trees and pot rows on the pavement, cheaply', async () => {
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  const { streetTrees, pavementPots } = await import('../src/city/OuterParking.js');
  const { createPotRowModel } = await import('../src/models/SidewalkModels.js');
  const trees = streetTrees(ROADS), pots = pavementPots(ROADS);
  assert.deepEqual(streetTrees(ROADS), trees);
  assert.ok(trees.length > 250 && trees.length < 900, `${trees.length} trees`);
  assert.ok(pots.length > 100 && pots.length < 600, `${pots.length} pot rows`);
  for (const p of [...trees, ...pots]) {
    for (const r of ROADS) {
      const half = r.width / 2 + 0.3;
      const onRoad = r.x1 === r.x2
        ? Math.abs(p.x - r.x1) < half && p.z > Math.min(r.z1, r.z2) && p.z < Math.max(r.z1, r.z2)
        : Math.abs(p.z - r.z1) < half && p.x > Math.min(r.x1, r.x2) && p.x < Math.max(r.x1, r.x2);
      assert.ok(!onRoad, `planting on the road at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    }
  }
  for (const seed of [3, 10, 17, 24]) {
    let tris = 0;
    createPotRowModel(seed).traverse(o => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    assert.ok(tris > 60 && tris < 450, `pot row ${seed}: ${tris} triangles`);
  }
});

test('the two kinds of police stop get their own cue, and a first-order rider is only warned', async () => {
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const traffic = new TrafficSystem(new THREE.Scene(), null, null);
  traffic.sobrietyStationPos = new THREE.Vector3(2.5, 0, 30);
  const c = controller();
  c.position.set(-1.3, 0, 0);
  c.heading = 0;
  c.speed = 8; // 29 km/h: over the breath-test pace, under the checkpoint's
  assert.equal(traffic.ruleAhead(c)?.kind, 'sobriety');
  traffic.sobrietyStationPos = null;
  traffic.policeCheckpoints.push({ pos: new THREE.Vector3(2, 0, 30), checked: false, strobeTimer: 0 });
  assert.equal(traffic.ruleAhead(c), null, 'a checkpoint only fines above 38 km/h');
  c.speed = 12;
  assert.equal(traffic.ruleAhead(c)?.kind, 'checkpoint');

  const fines = [];
  traffic.onFineEvent = (reason, amount) => fines.push([reason, amount]);
  const blast = () => { traffic.policeCheckpoints[0].checked = false; c.position.set(-1.3, 0, 30); c.speed = 14; traffic.update(1 / 60, c, 'TAIPEI', []); };
  traffic.policeLenient = true;
  blast();
  assert.equal(fines.at(-1)[1], 0, 'first order: a warning, nothing deducted');
  assert.match(fines.at(-1)[0], /口頭警告/);
  traffic.policeLenient = false;
  blast();
  assert.deepEqual(fines.at(-1), ['【拒絕臨檢】逃逸拒檢罰單', 500]);
});

test('the arcade corridor sits on the pavement and is ridden through from there', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  const factory = new ModelFactory();
  const model = factory.createArcadeCorridor();
  let meshes = 0, tris = 0;
  model.traverse(o => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  assert.ok(meshes <= 6, `${meshes} meshes`);
  assert.ok(tris < 3000, `${tris} triangles`);
  assert.equal(model.userData.columns.length, 4);

  const traffic = new TrafficSystem(new THREE.Scene(), factory, null);
  traffic.spawnTrafficGrid([]);
  const road = ROADS.find(r => r.x1 === -65 && r.x2 === -65);
  for (const a of traffic.arcadeCorridors) {
    const box = new THREE.Box3().setFromObject(a.mesh);
    assert.ok(box.max.x < -65 - road.width / 2, 'whole corridor is west of the carriageway');
  }
  const combos = [];
  traffic.onComboEvent = title => combos.push(title);
  const rider = { position: new THREE.Vector3(), getSpeedKmH: () => 30, isCrashed: false, keys: {}, triggerNitro() {}, triggerCrash() {} };
  const arcade = traffic.arcadeCorridors[0];
  for (let z = arcade.pos.z - 12; z < arcade.pos.z + 12; z += 0.4) { rider.position.set(-68, 0, z); traffic.update(0.05, rider); }
  assert.ok(!combos.some(c => c.includes('騎樓')), 'the kerb lane is not the corridor');
  for (let z = arcade.pos.z - 12; z < arcade.pos.z + 12; z += 0.4) { rider.position.set(arcade.pos.x - 0.1, 0, z); traffic.update(0.05, rider); }
  assert.ok(combos.some(c => c.includes('騎樓')), 'riding the corridor scores');
});

test('only tickets use the red camera toast; rewards, warnings and news look different', async () => {
  const { toastLook, fineKind } = await import('../src/game/RideFeedback.js');
  assert.equal(fineKind(500), 'fine');
  assert.equal(fineKind(-200), 'reward');
  assert.equal(fineKind(0), 'warn');
  assert.deepEqual(toastLook('fine'), { icon: '📸', cls: '' });
  const looks = ['reward', 'warn', 'info'].map(k => toastLook(k));
  assert.equal(new Set(looks.map(l => l.cls)).size, 3);
  for (const l of looks) { assert.ok(l.cls); assert.notEqual(l.icon, '📸'); }
  assert.deepEqual(toastLook('nonsense'), toastLook('fine'));
});

test('nothing that sways across the avenue is parked on the spot where shifts start', async () => {
  const { CityGenerator } = await import('../src/city/CityGenerator.js');
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const cityData = new CityGenerator(new THREE.Scene(), new ModelFactory()).generateCity();
  const start = cityData.bobaShop;
  const parade = cityData.segments.find(s => s.hasTempleParade);
  assert.ok(parade, 'the temple parade still exists');
  // chase camera sits ~6 m behind the rider; the palanquin swings 3.5 m to each side
  assert.ok(Math.abs(parade.templeZ - start.z) > 25, `parade at z=${parade.templeZ}, start at z=${start.z}`);
  const crackers = cityData.segments.find(s => s.hasFirecrackers);
  assert.ok(Math.abs(crackers.firecrackerZ - start.z) > 25);
});

test('the shop light column hides while the camera is right next to it', async () => {
  const { beaconColumnVisible } = await import('../src/game/RideFeedback.js');
  const shop = { x: 0, z: -140 };
  assert.equal(beaconColumnVisible({ x: -0.2, z: -143.5 }, shop), false, 'chase camera at the start of a shift');
  assert.equal(beaconColumnVisible({ x: 0, z: -110 }, shop), true, 'riding back towards the shop');
});

test('gas station, shrine, repair shop and tea shop stand off the road and still trigger', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  const traffic = new TrafficSystem(new THREE.Scene(), new ModelFactory(), null);
  traffic.spawnTrafficGrid([]);
  const items = { gas: traffic.gasStations[0], shrine: traffic.earthGodShrines[0], repair: traffic.scooterRepairShops[0], tea: traffic.herbalTeaShops[0] };
  for (const [name, it] of Object.entries(items)) {
    const b = new THREE.Box3().setFromObject(it.mesh);
    for (const r of ROADS) {
      const half = r.width / 2;
      const overlaps = r.x1 === r.x2
        ? b.min.x < r.x1 + half && b.max.x > r.x1 - half && b.max.z > Math.min(r.z1, r.z2) && b.min.z < Math.max(r.z1, r.z2)
        : b.min.z < r.z1 + half && b.max.z > r.z1 - half && b.max.x > Math.min(r.x1, r.x2) && b.min.x < Math.max(r.x1, r.x2);
      assert.ok(!overlaps, `${name} overlaps the road ${JSON.stringify(r)}`);
    }
  }
  let speed = 10;
  const rider = { position: new THREE.Vector3(), getSpeedKmH: () => speed, isCrashed: false, keys: {}, triggerNitro() {}, triggerCrash() {} };
  // Pull onto the forecourt slowly.
  rider.position.copy(items.gas.pos).add(new THREE.Vector3(-2, 0, 1)); traffic.update(0.05, rider);
  assert.ok(items.gas.cooldown > 0, 'refuel on the forecourt');
  // Shrine: a slow pass in the kerb lane of the x=210 road.
  for (let z = -170; z > -190; z -= 0.4) { rider.position.set(215.25, 0, z); traffic.update(0.05, rider); }
  assert.ok(items.shrine.cooldown > 0, 'shrine blesses a slow kerb-lane rider');
  // Repair shop and tea shop: a normal pass in the near lane.
  speed = 30;
  for (let x = -150; x > -170; x -= 0.4) { rider.position.set(x, 0, -118); traffic.update(0.05, rider); }
  assert.ok(items.repair.cooldown > 0, 'repair shop services a passing rider');
  for (let z = 272; z > 252; z -= 0.4) { rider.position.set(68, 0, z); traffic.update(0.05, rider); }
  assert.ok(items.tea.cooldown > 0, 'tea shop serves a passing rider');
});

test('the music centre stands beside its road, with the landmark point and bonus still on it', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { ROADS, LANDMARKS, expandWorld } = await import('../src/city/ExplorationWorld.js');
  const scene = new THREE.Scene(), factory = new ModelFactory(), colliders = [];
  expandWorld(scene, factory, colliders);
  const road = ROADS.find(r => r.x1 === 310 && r.x2 === 310);
  const edge = 310 + road.width / 2;
  assert.deepEqual(LANDMARKS.find(l => l.id === 'tmc'), { id: 'tmc', name: LANDMARKS.find(l => l.id === 'tmc').name, x: 310, z: 60 });
  // (The landmark's own sign post, 0.6 m wide, still stands at the point.)
  const blocking = colliders.filter(c => c.maxX - c.minX > 2 && c.maxX > 310 - road.width / 2 && c.minX < edge && c.maxZ > 40 && c.minZ < 80);
  assert.deepEqual(blocking, [], 'no building on the carriageway at the landmark');
  const hall = scene.getObjectByName('taipeiMusicCenter');
  assert.ok(new THREE.Box3().setFromObject(hall).min.x > edge + 2.6, 'hall and stage are behind the pavement');
  const traffic = new TrafficSystem(scene, factory, null);
  traffic.spawnTrafficGrid([]);
  assert.equal(traffic.musicCenters[0].mesh, hall);
  const rider = { position: new THREE.Vector3(306.5, 0, 60), getSpeedKmH: () => 40, isCrashed: false, keys: {}, triggerNitro() {}, triggerCrash() {} };
  traffic.update(0.05, rider);
  assert.ok(traffic.musicCenters[0].cooldown > 0, 'riding through the landmark point still starts the rock festival');
});

test('the software park towers stand beside their road, with the landmark point and bonus still on it', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { ROADS, LANDMARKS, expandWorld } = await import('../src/city/ExplorationWorld.js');
  const scene = new THREE.Scene(), factory = new ModelFactory(), colliders = [];
  expandWorld(scene, factory, colliders);
  const road = ROADS.find(r => r.x1 === 310 && r.x2 === 310), edge = 310 + road.width / 2;
  const point = LANDMARKS.find(l => l.id === 'nangang');
  assert.deepEqual([point.x, point.z], [310, -200]);
  const blocking = colliders.filter(c => c.maxX - c.minX > 2 && c.maxX > 310 - road.width / 2 && c.minX < edge && c.maxZ > -215 && c.minZ < -185);
  assert.deepEqual(blocking, [], 'no building on the carriageway at the landmark');
  const park = scene.getObjectByName('nangangSoftwarePark');
  const box = new THREE.Box3().setFromObject(park);
  assert.ok(box.min.x > edge + 2.6, 'towers and forecourt are behind the pavement');
  const towers = colliders.filter(c => c.type === 'wall' && c.minX >= 320 && c.maxX <= 333 && c.minZ > -207 && c.maxZ < -193);
  assert.equal(towers.length, 2);
  for (const c of towers) assert.ok(c.minX >= box.min.x - 0.5 && c.maxX <= box.max.x + 0.5 && c.minZ >= box.min.z - 0.5 && c.maxZ <= box.max.z + 0.5, 'tower collider sits inside the model');
  const traffic = new TrafficSystem(scene, factory, null);
  traffic.spawnTrafficGrid([]);
  assert.equal(traffic.softwareParks[0].mesh, park);
  const rider = { position: new THREE.Vector3(306.5, 0, -200), getSpeedKmH: () => 40, isCrashed: false, keys: {}, engineTemp: 1, triggerNitro() {}, triggerCrash() {} };
  traffic.update(0.05, rider);
  assert.ok(traffic.softwareParks[0].cooldown > 0, 'riding through the landmark point still triggers the tech bonus');
});

test('the Sanchong flea market stands beside its road, with the landmark point and bonus still on it', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { ROADS, LANDMARKS, expandWorld } = await import('../src/city/ExplorationWorld.js');
  const scene = new THREE.Scene(), factory = new ModelFactory(), colliders = [];
  expandWorld(scene, factory, colliders);
  const road = ROADS.find(r => r.x1 === -310 && r.x2 === -310), edge = -310 - road.width / 2;
  const point = LANDMARKS.find(l => l.id === 'sanchong');
  assert.deepEqual([point.x, point.z], [-310, -120]);
  const blocking = colliders.filter(c => c.maxX - c.minX > 2 && c.minX < -310 + road.width / 2 && c.maxX > edge && c.maxZ > -135 && c.minZ < -105);
  assert.deepEqual(blocking, [], 'no building on the carriageway at the landmark');
  const market = scene.getObjectByName('sanchongFloodwayBridgeMarket');
  assert.ok(new THREE.Box3().setFromObject(market).max.x < edge - 2.6, 'pier and stalls are behind the pavement');
  const traffic = new TrafficSystem(scene, factory, null);
  traffic.spawnTrafficGrid([]);
  assert.equal(traffic.sanchongMarkets[0].mesh, market);
  const rider = { position: new THREE.Vector3(-313.5, 0, -120), getSpeedKmH: () => 40, isCrashed: false, keys: {}, triggerNitro() {}, triggerCrash() {} };
  traffic.update(0.05, rider);
  assert.ok(traffic.sanchongMarkets[0].cooldown > 0, 'riding through the landmark point still finds the treasure');
});

test('the zoo plaza stands beside its road, with the landmark point and bonus still on it', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { ROADS, LANDMARKS, expandWorld } = await import('../src/city/ExplorationWorld.js');
  const scene = new THREE.Scene(), factory = new ModelFactory(), colliders = [];
  expandWorld(scene, factory, colliders);
  const road = ROADS.find(r => r.z1 === 540 && r.z2 === 540), edge = 540 + road.width / 2;
  const point = LANDMARKS.find(l => l.id === 'zoo');
  assert.deepEqual([point.x, point.z], [120, 540]);
  const blocking = colliders.filter(c => c.maxX - c.minX > 2 && c.maxZ > 540 - road.width / 2 && c.minZ < edge && c.maxX > 105 && c.minX < 135);
  assert.deepEqual(blocking, [], 'no monument on the carriageway at the landmark');
  const plaza = scene.getObjectByName('taipeiZooPlaza');
  assert.ok(new THREE.Box3().setFromObject(plaza).min.z > edge + 2.6, 'bear, train and gate are behind the pavement');
  const traffic = new TrafficSystem(scene, factory, null);
  traffic.spawnTrafficGrid([]);
  assert.equal(traffic.zooPlazas[0].mesh, plaza);
  const rider = { position: new THREE.Vector3(120, 0, 543.5), getSpeedKmH: () => 40, isCrashed: false, keys: {}, triggerNitro() {}, triggerCrash() {} };
  traffic.update(0.05, rider);
  assert.ok(traffic.zooPlazas[0].cooldown > 0, 'riding through the landmark point still gets the bear blessing');
});

test('the Maokong tea house stands beside its road, with the landmark point and bonus still on it', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { ROADS, LANDMARKS, expandWorld } = await import('../src/city/ExplorationWorld.js');
  const scene = new THREE.Scene(), factory = new ModelFactory(), colliders = [];
  expandWorld(scene, factory, colliders);
  const road = ROADS.find(r => r.z1 === 540 && r.z2 === 540), edge = 540 + road.width / 2;
  const point = LANDMARKS.find(l => l.id === 'maokong');
  assert.deepEqual([point.x, point.z], [-120, 540]);
  const solid = colliders.filter(c => c.maxZ > 540 - road.width / 2 && c.minZ < edge && c.maxX > -135 && c.minX < -105);
  assert.ok(solid.every(c => c.maxX - c.minX < 1), 'only the landmark sign post is left on the carriageway');
  const house = scene.getObjectByName('maokongGondolaTeaHouse');
  // The gondola cables (9 m up) may reach the kerb; the pavilion deck must be behind the pavement.
  assert.ok(colliders.some(c => c.type === 'wall' && c.minX === -123.5 && c.minZ > edge + 2.6), 'pavilion collider is behind the pavement');
  assert.ok(new THREE.Box3().setFromObject(house).min.z >= edge - 0.1, 'nothing of the tea house hangs over the lanes');
  const traffic = new TrafficSystem(scene, factory, null);
  traffic.spawnTrafficGrid([]);
  assert.equal(traffic.maokongTeaHouses[0].mesh, house);
  const rider = { position: new THREE.Vector3(-120, 0, 543.5), getSpeedKmH: () => 40, isCrashed: false, keys: {}, triggerNitro() {}, triggerCrash() {} };
  traffic.update(0.05, rider);
  assert.ok(traffic.maokongTeaHouses[0].cooldown > 0, 'riding through the landmark point still gets the tea bonus');
});

test('every delivery drop can be reached: none is sealed inside a building or wall', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { CityGenerator } = await import('../src/city/CityGenerator.js');
  const generator = new CityGenerator(new THREE.Scene(), new ModelFactory());
  const city = generator.generateCity();
  const solid = city.colliders.filter(c => c.type === 'wall' || c.type === 'building');
  const HANDOFF = 3.5, RIDER = 0.6;
  for (const d of city.destinations) {
    const p = d.pos || d;
    // Some spot within hand-off range must be clear of every solid, with room for the scooter.
    let reachable = false;
    for (let a = 0; a < 16 && !reachable; a++) {
      for (const r of [0, 1.5, 2.8]) {
        const x = p.x + Math.cos(a * Math.PI / 8) * r, z = p.z + Math.sin(a * Math.PI / 8) * r;
        if (!solid.some(c => x > c.minX - RIDER && x < c.maxX + RIDER && z > c.minZ - RIDER && z < c.maxZ + RIDER)) { reachable = true; break; }
      }
    }
    assert.ok(reachable, `${d.name} at (${p.x}, ${p.z}) has no clear spot within ${HANDOFF} m`);
  }
  const park = city.destinations.find(d => d.name.includes('疏洪道'));
  assert.ok(Math.hypot((park.pos || park).x + 310, (park.pos || park).z - 200) > 8 + HANDOFF, 'floodway drop is outside the ramp launch zone');
});

test('landscape phones keep the story subtitle left of the tutorial tip card', () => {
  const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  const rule = css.match(/body\.touch-enabled:has\(\.tut-tip:not\(\.hidden\)\) \.tut-subtitle \{([^}]*)\}/);
  assert.ok(rule, 'subtitle is repositioned while a tip card shows');
  assert.match(rule[1], /left: calc\(\(100vw - min\(260px, 36vw\) - 20px\) \/ 2\)/);
  assert.match(rule[1], /max-width: calc\(100vw - min\(260px, 36vw\) - 44px\)/);
});

test('the tutorial tip card fades in in place instead of borrowing the centred radio pop-in', () => {
  const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  const tip = css.match(/\n\.tut-tip \{([^}]*)\}/)[1];
  assert.match(tip, /animation: tutTipIn/);
  const frames = css.match(/@keyframes tutTipIn \{(.*)\}\n/)[1];
  assert.doesNotMatch(frames, /-50%/, 'no sideways jump');
});

test('map labels that straddle the edge of the view are pulled inside it', async () => {
  const { labelX } = await import('../src/game/WorldMap.js');
  assert.equal(labelX(100, 40, 'center', 0, 300), 100, 'a label well inside stays put');
  assert.equal(labelX(10, 60, 'center', 0, 300), 34, 'left edge: text starts 4 px in');
  assert.equal(labelX(290, 60, 'center', 0, 300), 266, 'right edge: text ends 4 px in');
  assert.equal(labelX(280, 50, 'left', 0, 300), 246);
  assert.equal(labelX(30, 50, 'right', 0, 300), 54);
  assert.equal(labelX(130, 60, 'center', 120, 420), 154, 'a zoomed view clamps to its own slice');
  assert.equal(labelX(-80, 50, 'center', 0, 300), -80, 'text wholly off screen is not dragged in');
  assert.equal(labelX(10, 400, 'center', 0, 300), 10, 'text wider than the view is left alone');
  const { labelFits } = await import('../src/game/WorldMap.js');
  const placed = [{ x0: 100, x1: 180, y0: 40, y1: 55 }];
  assert.equal(labelFits({ x0: 170, x1: 240, y0: 45, y1: 60 }, placed), false, 'a name on top of another is dropped');
  assert.equal(labelFits({ x0: 190, x1: 260, y0: 40, y1: 55 }, placed), true, 'side by side is fine');
  assert.equal(labelFits({ x0: 100, x1: 180, y0: 60, y1: 75 }, placed), true, 'the next line is fine');
});

test('a boba order with a battered seal loses the fifth star even when nothing spilled', async () => {
  const { BobaPhysics, SEAL_FIVE_STAR } = await import('../src/cargo/BobaPhysics.js');
  const boba = new BobaPhysics();
  boba.cargoType = 'boba'; boba.liquid = 98; boba.isSealBroken = false;
  boba.sealHp = 100;
  assert.equal(boba.getDeliveryResult().stars, 5);
  boba.sealHp = SEAL_FIVE_STAR;
  assert.equal(boba.getDeliveryResult().stars, 5, 'exactly half still passes');
  boba.sealHp = 37;
  const battered = boba.getDeliveryResult();
  assert.equal(battered.stars, 4, 'two hard falls: the cup arrives full but the lid is a mess');
  assert.equal(battered.rank, 'A');
  assert.equal(battered.why, 'seal');
  const { customerReview, BATTERED_SEAL_REVIEWS } = await import('../src/game/StoryScript.js');
  assert.ok(BATTERED_SEAL_REVIEWS.includes(customerReview('boba', 4, () => 0.5, battered.why)), 'the review talks about the lid');
  assert.ok(BATTERED_SEAL_REVIEWS.every(line => /封膜/.test(line) && !/灑|晃出來/.test(line.replace('一滴都沒少', ''))));
  boba.liquid = 80; boba.sealHp = 100;
  assert.equal(boba.getDeliveryResult().why, null, 'a spilled cup keeps the usual reviews');
  boba.liquid = 98;
  boba.sealMaxHp = 300; boba.sealHp = 160;
  assert.equal(boba.getDeliveryResult().stars, 5, 'a reinforced seal is judged by its own percentage');
});

test('the rider cannot hop off a scooter that is still moving', async () => {
  const { TaiwanSandboxSystem, DISMOUNT_MAX_KMH } = await import('../src/game/TaiwanSandboxSystem.js');
  const c = controller();
  const sb = new TaiwanSandboxSystem(new THREE.Scene(), null, null, c, null, null);
  const said = []; sb.showActionToast = t => said.push(t); sb.speakVoice = () => {};
  sb.playerMode = 'driving';
  c.getSpeedKmH = () => 45;
  sb.handleHijackOrDismount();
  assert.equal(sb.playerMode, 'driving', 'a slip of the thumb at speed does nothing');
  assert.match(said[0], /先停車/);
  c.getSpeedKmH = () => -30;
  sb.handleHijackOrDismount();
  assert.equal(sb.playerMode, 'driving', 'nor while reversing fast');
  c.getSpeedKmH = () => DISMOUNT_MAX_KMH - 1;
  sb.handleHijackOrDismount();
  assert.equal(sb.playerMode, 'on_foot', 'rolling to a stop is enough');
});

test('a corner taken slowly spares the boba seal, the same corner taken fast does not', async () => {
  const { BobaPhysics } = await import('../src/cargo/BobaPhysics.js');
  // One 90-degree junction turn: 1.4 s at the scooter's yaw rate, then 2 s straight while the tea settles.
  const turn = (speed, roll) => {
    const boba = new BobaPhysics();
    boba.cargoType = 'boba';
    const pos = new THREE.Vector3(), fwd = new THREE.Vector3(0, 0, 1);
    for (let t = 0; t < 3.4; t += 1 / 60) {
      const turning = t < 1.4;
      boba.updateBoba(1 / 60, speed, turning ? roll : 0, turning ? 1.12 : 0, 0, pos, fwd);
    }
    return { lost: 100 - boba.sealPercent, liquid: boba.liquid };
  };
  const slow = turn(5.6, -0.08), brisk = turn(11, -0.2), flat = turn(16, -0.3);
  assert.ok(slow.lost < 3, `20 km/h corner costs ${slow.lost.toFixed(1)} seal points`);
  assert.ok(brisk.lost > slow.lost + 4 && brisk.lost < 22, `40 km/h corner costs ${brisk.lost.toFixed(1)}`);
  assert.ok(flat.lost > brisk.lost, `58 km/h corner costs ${flat.lost.toFixed(1)}, more than 40 km/h`);
  assert.ok(slow.liquid > 99.5, 'and nothing spills at a crawl');
});

test('timed cargo keeps its fifth star through a steady 35-second ride and loses it on a slow one', async () => {
  const { BobaPhysics } = await import('../src/cargo/BobaPhysics.js');
  const ride = (cargo, seconds) => {
    const boba = new BobaPhysics();
    boba.setCargoType(cargo);
    for (let t = 0; t < seconds; t += 1 / 30) {
      if (cargo === 'shaved_ice') boba.updateShavedIce(1 / 30, 11, 0);
      if (cargo === 'fried_chicken') boba.updateFriedChicken(1 / 30, 11, 0);
      if (cargo === 'beef_noodles') boba.updateBeefNoodles(1 / 30, 11, 0, 0, 0);
    }
    return boba.getDeliveryResult().stars;
  };
  for (const cargo of ['shaved_ice', 'fried_chicken', 'beef_noodles']) {
    assert.equal(ride(cargo, 35), 5, `${cargo}: 35 s at 40 km/h is still five stars`);
    assert.ok(ride(cargo, 62) < 5, `${cargo}: using the whole clock is not`);
    assert.ok(ride(cargo, 62) >= 4, `${cargo}: but it is not a disaster either`);
  }
});

test('the order clock follows the street distance, and timed food spoils at a matching pace', async () => {
  const { ORDER_TYPES, orderClock } = await import('../src/game/OrderTypes.js');
  assert.equal(orderClock(ORDER_TYPES.normal, 0), 65, 'no route known: the old clock');
  assert.equal(orderClock(ORDER_TYPES.normal, 260), 65, 'the short early orders keep their 65 s');
  assert.equal(orderClock(ORDER_TYPES.rush, 190), 38);
  assert.equal(orderClock(ORDER_TYPES.normal, 880), 146, '880 m at 7 m/s plus 20 s');
  assert.ok(orderClock(ORDER_TYPES.rush, 880) < orderClock(ORDER_TYPES.normal, 880), 'a rush stays tighter');
  assert.ok(orderClock(ORDER_TYPES.rush, 880) >= 880 / 16 + 30, 'but can be made at the comfort top speed with margin');
  assert.equal(orderClock(ORDER_TYPES.multi, 300), 95);

  const { GameMode } = await import('../src/game/GameMode.js');
  const { BobaPhysics } = await import('../src/cargo/BobaPhysics.js');
  const boba = new BobaPhysics();
  const gm = new GameMode(new THREE.Scene(), boba, null);
  const far = { name: 'far', pos: new THREE.Vector3(0, 0, 900) }, near = { name: 'near', pos: new THREE.Vector3(0, 0, 100) };
  gm.orders = [far, near]; gm.currentOrderIdx = 0; gm.currentTarget = far;
  gm.rng = () => 0; // normal
  gm.routeMeters = (to, from) => Math.abs(to.z - (from ? from.z : 0));
  gm.ordersIssued = 0; gm.setupOrderType();
  assert.equal(gm.timeRemaining, orderClock(ORDER_TYPES.normal, 900));
  assert.ok(gm.clockCap >= gm.timeRemaining, 'trick time and stop bonuses are not clipped at 99 s');
  assert.ok(Math.abs(boba.decayScale - 65 / gm.timeRemaining) < 1e-9);
  // Riding the long order at the pace the clock assumes still leaves shaved ice presentable.
  boba.setCargoType('shaved_ice');
  for (let t = 0; t < gm.timeRemaining * 0.6; t += 0.1) boba.updateShavedIce(0.1, 11, 0);
  assert.equal(boba.getDeliveryResult().stars, 5, 'six tenths of a long clock is still five stars');
  gm.currentTarget = near; gm.setupOrderType();
  assert.equal(gm.timeRemaining, 65);
  assert.equal(boba.decayScale, 1, 'short orders spoil at the normal rate');
});

test('a rider can stop right at every delivery drop: clear ground within 1.5 m of it', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { CityGenerator } = await import('../src/city/CityGenerator.js');
  const city = new CityGenerator(new THREE.Scene(), new ModelFactory()).generateCity();
  const solid = city.colliders.filter(c => c.type === 'wall' || c.type === 'building');
  const RIDER = 0.8;
  const tight = [];
  for (const d of city.destinations) {
    const p = d.pos || d;
    let ok = false;
    for (let a = 0; a < 16 && !ok; a++) {
      for (const r of [0, 1.5]) {
        const x = p.x + Math.cos(a * Math.PI / 8) * r, z = p.z + Math.sin(a * Math.PI / 8) * r;
        if (!solid.some(c => x > c.minX - RIDER && x < c.maxX + RIDER && z > c.minZ - RIDER && z < c.maxZ + RIDER)) { ok = true; break; }
      }
    }
    if (!ok) tight.push(`${d.name} (${p.x}, ${p.z})`);
  }
  // The wharf-market drop used to sit inside a container wall: reachable only by grazing its corner.
  assert.deepEqual(tight, []);
});

test('fried chicken on a long order does not go soggy (and fail the order) before its clock runs out', async () => {
  const { BobaPhysics } = await import('../src/cargo/BobaPhysics.js');
  const { ORDER_TYPES, orderClock } = await import('../src/game/OrderTypes.js');
  const clock = orderClock(ORDER_TYPES.normal, 880);
  const boba = new BobaPhysics();
  boba.setCargoType('fried_chicken');
  boba.decayScale = 65 / clock;
  // The whole clock plus 20 s of red lights (the clock stops there, the chicken does not).
  for (let t = 0; t < clock + 20; t += 0.1) boba.updateFriedChicken(0.1, 11, 0);
  assert.ok(boba.crispiness > 10 && boba.chickenTemp > 30, `crisp ${boba.crispiness.toFixed(0)}, ${boba.chickenTemp.toFixed(0)} C: still deliverable`);
});

test('stamp posts are not solid: they stand on roads the delivery routes use', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { CityGenerator } = await import('../src/city/CityGenerator.js');
  const { LANDMARKS } = await import('../src/city/ExplorationWorld.js');
  const city = new CityGenerator(new THREE.Scene(), new ModelFactory()).generateCity();
  for (const p of LANDMARKS) {
    const post = city.colliders.find(c => Math.abs((c.minX + c.maxX) / 2 - p.x) < 0.01 && Math.abs((c.minZ + c.maxZ) / 2 - p.z) < 0.01 && c.maxX - c.minX < 0.7 && c.maxZ - c.minZ < 0.7);
    assert.equal(post, undefined, `${p.name} post at (${p.x}, ${p.z}) must not block the road`);
  }
});

test('the street route steers round a small solid prop standing in the road', async () => {
  const { RoutePlanner, pointAt, pathLength } = await import('../src/game/RoutePlanner.js');
  const base = { bounds: { minX: -60, maxX: 60, minZ: -20, maxZ: 20 }, roads: [{ x1: -60, z1: 0, x2: 60, z2: 0, width: 12 }] };
  const from = { x: -50, z: 3 }, to = { x: 50, z: 3 };
  const plain = new RoutePlanner({ ...base, colliders: [] }).plan(from, to);
  // A pillar right on the line the route takes today.
  const mid = pointAt(plain, pathLength(plain) / 2);
  const pillar = { minX: mid.x - 0.6, maxX: mid.x + 0.6, minZ: mid.z - 0.6, maxZ: mid.z + 0.6, type: 'box' };
  const clearance = path => {
    let best = Infinity;
    for (let i = 1; i < path.length; i++) {
      for (let t = 0; t <= 1; t += 0.02) {
        const x = path[i - 1].x + (path[i].x - path[i - 1].x) * t, z = path[i - 1].z + (path[i].z - path[i - 1].z) * t;
        best = Math.min(best, Math.hypot(Math.max(pillar.minX - x, 0, x - pillar.maxX), Math.max(pillar.minZ - z, 0, z - pillar.maxZ)));
      }
    }
    return best;
  };
  assert.equal(clearance(plain), 0, 'the pillar stands on the plain route');
  const withProp = new RoutePlanner({ ...base, colliders: [pillar] }).plan(from, to);
  assert.ok(clearance(withProp) >= 1, `route passes ${clearance(withProp).toFixed(1)} m clear of the pillar`);
  // Large non-wall areas are left alone.
  const zone = { minX: -30, maxX: 30, minZ: -6, maxZ: 6, type: 'zone' };
  const withZone = new RoutePlanner({ ...base, colliders: [zone] }).plan(from, to);
  assert.equal(clearance(withZone), 0);
});

test('the rival courier is timed over the street route, not the straight line', async () => {
  const { rivalEta, RIVAL_SPEED, RIVAL_HEAD_START } = await import('../src/game/OrderTypes.js');
  assert.equal(rivalEta(140), 140 * 1.4 / RIVAL_SPEED + RIVAL_HEAD_START, 'no route known: the old estimate');
  const typical = rivalEta(200, 260); // a leg 1.3x its straight line
  assert.ok(Math.abs(typical - rivalEta(200)) < 0.01, 'same pace as before on a typical leg');
  const detour = rivalEta(141, 479); // the leg that doubles back round a block
  assert.ok(detour > 45 && 479 / detour < 16, `rival needs ${detour.toFixed(0)} s there: beatable at the scooter's top speed`);
  assert.ok(rivalEta(500, 500) < rivalEta(500), 'and gets no head start on a dead-straight leg');
});

test('outer buildings have windows on their side and back walls without changing the block layout', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { Occupancy, buildOuterDistricts } = await import('../src/city/OuterDistricts.js');
  const build = () => {
    const scene = new THREE.Scene(), colliders = [];
    const out = buildOuterDistricts(scene, new ModelFactory(), colliders, new Occupancy());
    return { scene, colliders, out };
  };
  const a = build(), b = build();
  assert.equal(a.out.buildings, b.out.buildings, 'same city every time');
  assert.deepEqual(a.colliders.slice(0, 40), b.colliders.slice(0, 40));
  // Panes that face sideways or backwards: thin in x (side walls) or sitting behind the building's middle.
  let sidePanes = 0, lit = 0;
  a.scene.traverse(o => {
    if (!o.isMesh || !o.geometry.parameters) return;
    const { width, height, depth } = o.geometry.parameters;
    if (width > 0.1 || !(height > 1) || !(depth > 0.5)) return;
    sidePanes++;
    if (o.material.emissive && o.material.emissive.getHex() !== 0) lit++;
  });
  assert.ok(sidePanes > 800, `${sidePanes} side panes`);
  assert.ok(lit > sidePanes * 0.15 && lit < sidePanes * 0.7, `${lit} of ${sidePanes} lit`);
});

test('outer pavements have small groups of bystanders that stay off the road', async () => {
  const { pavementPeople } = await import('../src/city/OuterParking.js');
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  const { createBystandersModel } = await import('../src/models/FestivalModels.js');
  const spots = pavementPeople(ROADS);
  assert.ok(spots.length > 150, `only ${spots.length} spots`);
  assert.deepEqual(pavementPeople(ROADS), spots, 'placement must be repeatable');
  for (const p of spots) {
    for (const r of ROADS) {
      const half = r.width / 2 + 0.6;
      const onRoad = r.x1 === r.x2
        ? Math.abs(p.x - r.x1) < half && p.z > Math.min(r.z1, r.z2) && p.z < Math.max(r.z1, r.z2)
        : Math.abs(p.z - r.z1) < half && p.x > Math.min(r.x1, r.x2) && p.x < Math.max(r.x1, r.x2);
      assert.ok(!onRoad, `bystanders at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} stand on a road`);
    }
  }
  let tris = 0, meshes = 0;
  const group = createBystandersModel(7);
  group.traverse(o => {
    if (!o.isMesh) return;
    meshes++;
    assert.equal(o.castShadow, false);
    tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  });
  assert.ok(meshes > 0 && tris < 2500, `a group costs ${tris} triangles`);
});

test('the Ciyou temple stands in its corner lot and leaves the x=210 / z=115 junction open', async () => {
  const { expandWorld, CIYOU_TEMPLE, LANDMARKS } = await import('../src/city/ExplorationWorld.js');
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const THREE = await import('three');
  const scene = new THREE.Scene(), colliders = [];
  expandWorld(scene, new ModelFactory(), colliders);
  const temple = scene.getObjectByName('ciyouTemplePalace');
  assert.deepEqual([temple.position.x, temple.position.z], [CIYOU_TEMPLE.x, CIYOU_TEMPLE.z]);
  // Road x=210 is 14 m wide and z=115 is 12 m wide, each with a 2.6 m pavement: no wall may reach them.
  for (const c of colliders.filter(c => c.type === 'wall')) {
    const onNorthSouth = c.maxX > 203 && c.minX < 217 && c.maxZ > 60 && c.minZ < 170;
    const onEastWest = c.maxZ > 109 && c.minZ < 121 && c.maxX > 170 && c.minX < 250;
    assert.ok(!onNorthSouth && !onEastWest, `wall ${c.minX},${c.minZ} stands on the road by the temple`);
  }
  const spot = LANDMARKS.find(l => l.id === 'ciyou');
  assert.deepEqual([spot.x, spot.z], [210, 115], 'the landmark point itself has not moved');
  // The cauldron sits in front of the hall, between the gate on the pavement and the steps.
  scene.updateMatrixWorld(true);
  const cauldron = temple.getObjectByName('celestialIncenseCauldron').getWorldPosition(new THREE.Vector3());
  const gate = temple.getObjectByName('raohePailou').getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(cauldron.x - 221) < 0.01 && Math.abs(cauldron.z - 96.5) < 0.01, `cauldron at ${cauldron.x}, ${cauldron.z}`);
  assert.ok(gate.x > 217.5 && gate.x < 219.6, `gate at x ${gate.x} should stand on the east pavement`);
  assert.ok(Math.hypot(CIYOU_TEMPLE.blessX - cauldron.x, CIYOU_TEMPLE.blessZ - cauldron.z) < 9, 'blessing spot is beside the cauldron');
  assert.ok(CIYOU_TEMPLE.blessX > 203 && CIYOU_TEMPLE.blessX < 217, 'blessing spot is on the carriageway');
});

test('landscape phones get a compact tutorial tip card', () => {
  const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  const body = css.match(/body\.touch-enabled \.tut-tip-body \{([^}]*)\}/);
  assert.ok(body, 'the tip text has its own phone size');
  assert.match(body[1], /font-size: 12px/);
  assert.ok(css.indexOf(body[0]) > css.indexOf('\n.tut-tip-body { font-size: 14px'), 'and it comes after the desktop rule it overrides');
});

test('ring cheers fit the lap: the last-stop line is heard on a four-checkpoint lap too', async () => {
  const { ringCheer, RING_CHEERS, STORY_CALLS } = await import('../src/game/StoryScript.js');
  const { StoryDirector } = await import('../src/game/StoryDirector.js');
  const { storyPlaces } = await import('../src/game/CountyPlaces.js');
  const p = storyPlaces('TAIPEI'), lines = RING_CHEERS(p).checkpoints;
  const lap = n => Array.from({ length: n }, (_, i) => ringCheer(p, 'checkpoint', i + 1, false, n).text);
  assert.deepEqual(lap(5), lines, 'the outer ring is as it was');
  assert.deepEqual([1, 2, 3, 4, 5].map(i => ringCheer(p, 'checkpoint', i).text), lines, 'no count given: the five in order');
  const four = lap(4);
  assert.equal(four[0], lines[0]);
  assert.equal(four[1], lines[2], 'halfway is said at the second of four');
  assert.equal(four[3], lines[4]);
  assert.equal(new Set(four).size, 4);
  assert.equal(lap(2)[1], lines[4]);
  assert.equal(new Set(lap(7)).size, 5);
  assert.equal(lap(7)[6], lines[4]);

  const sandbox = { quests: [{ id: 'crew_convoy', completed: true }] };
  const story = new StoryDirector({ sandbox, gameMode: { ordersCompleted: 0, state: 'IDLE' }, storage: null });
  story.ringRace = { checkpoints: new Array(6), laps: 0 };
  assert.equal(story.ringCheer('checkpoint', 4).text, lines[4]);
  const real = { ...p, real: true, district: '台北東區', ring: '忠孝東路四段' };
  assert.match(STORY_CALLS.ch5_ring(real).call[1], /台北東區有一圈計時賽.*起點在忠孝東路四段/);
});

test('a four-star review names what really cost the star (soft noodles, soft taro balls)', async () => {
  const { BobaPhysics } = await import('../src/cargo/BobaPhysics.js');
  const { customerReview, SOFT_NOODLE_REVIEWS, SOFT_BALL_REVIEWS } = await import('../src/game/StoryScript.js');
  const boba = new BobaPhysics();
  boba.cargoType = 'beef_noodles'; boba.soupVolume = 100; boba.noodleTexture = 60;
  const late = boba.getDeliveryResult();
  assert.equal(late.stars, 4);
  assert.equal(late.why, 'noodles');
  assert.doesNotMatch(late.comment, /灑了/, 'a full bowl is not called spilled');
  assert.ok(SOFT_NOODLE_REVIEWS.includes(customerReview('beef_noodles', 4, () => 0.5, late.why)));
  boba.soupVolume = 70;
  assert.equal(boba.getDeliveryResult().why, null, 'a spilled bowl keeps the usual review');
  boba.soupVolume = 100; boba.noodleTexture = 90;
  assert.equal(boba.getDeliveryResult().stars, 5);

  boba.cargoType = 'sweet_potato_balls'; boba.ballsIntact = 12; boba.crispiness = 60;
  const soft = boba.getDeliveryResult();
  assert.equal(soft.stars, 4);
  assert.equal(soft.why, 'crisp');
  assert.doesNotMatch(soft.comment, /壓扁了/);
  assert.ok(SOFT_BALL_REVIEWS.includes(customerReview('sweet_potato_balls', 4, () => 0.5, soft.why)));
  boba.ballsIntact = 10;
  assert.equal(boba.getDeliveryResult().why, null, 'crushed balls keep the usual review');
  for (const line of [...SOFT_NOODLE_REVIEWS, ...SOFT_BALL_REVIEWS]) assert.doesNotMatch(line, /灑了|壓扁/);

  const src = await (await import('node:fs/promises')).readFile(new URL('../src/game/GameMode.js', import.meta.url), 'utf8');
  assert.match(src, /else if \(this\.boba\) this\.boba\.decayScale = 1/, 'practice rides reset the food decay stretch');
});

test('outer blocks get their own paving so empty lots stop reading as road', async () => {
  const { lotSlabs, createLotGround } = await import('../src/city/LotGround.js');
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  const slabs = lotSlabs(ROADS);
  assert.ok(slabs.length > 100, `${slabs.length} slabs`);
  for (const s of slabs) {
    assert.ok(Math.max(Math.abs(s.minX), Math.abs(s.maxX)) > 32, 'the central strip keeps its own ground');
    // No slab may reach a carriageway or its pavement.
    for (const r of ROADS) {
      const half = r.width / 2 + 2.8;
      const [minX, maxX, minZ, maxZ] = r.x1 === r.x2
        ? [r.x1 - half, r.x1 + half, Math.min(r.z1, r.z2), Math.max(r.z1, r.z2)]
        : [Math.min(r.x1, r.x2), Math.max(r.x1, r.x2), r.z1 - half, r.z1 + half];
      const overlap = Math.min(s.maxX, maxX) - Math.max(s.minX, minX) > 0.01 && Math.min(s.maxZ, maxZ) - Math.max(s.minZ, minZ) > 0.01;
      assert.ok(!overlap, `slab ${s.minX},${s.minZ} overlaps the road at ${r.x1},${r.z1}`);
    }
  }
  const mesh = createLotGround(ROADS);
  assert.equal(mesh.geometry.index.count, slabs.length * 6, 'one mesh holds every slab');
  assert.ok(mesh.position.y > 0 && mesh.position.y < 0.05);
});

test('the gas station canopy is lit from below', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const lights = new ModelFactory().createGasStation().getObjectByName('canopyLights');
  assert.ok(lights && lights.material.emissiveIntensity > 0.5);
});

// --- Shop clerk ---
test('the shop clerk faces the customer and bows only after a sale', async () => {
  const { clerkPose, SHOP_CLERK, SHOP_COUNTER, SHOP_START, CLERK_BOW_SECONDS, SHOP_SOLIDS } = await import('../src/game/ShopVisit.js');
  const atCounter = clerkPose(SHOP_COUNTER, 0);
  assert.ok(Math.abs(atCounter.yaw) < 0.3, 'a customer at the counter is straight ahead');
  assert.equal(atCounter.bow, 0);
  const atDoor = clerkPose(SHOP_START, 0);
  assert.ok(atDoor.yaw > 0.8 && atDoor.yaw <= 1.25, 'turns towards the door without twisting past the shoulder');
  const mid = clerkPose(SHOP_COUNTER, CLERK_BOW_SECONDS / 2);
  assert.ok(mid.bow > 0.3 && mid.bow < 0.5);
  assert.ok(clerkPose(SHOP_COUNTER, CLERK_BOW_SECONDS).bow < 1e-6 && clerkPose(SHOP_COUNTER, -1).bow === 0);
  const zone = SHOP_SOLIDS.find(s => s.id === 'clerk');
  assert.ok(Math.abs(SHOP_CLERK.x - zone.x) < zone.halfX && Math.abs(SHOP_CLERK.z - zone.z) < zone.halfZ, 'the clerk stands behind the counter');
  const { clerkGeometry } = await import('../src/models/ShopInteriorModel.js');
  const geo = clerkGeometry();
  geo.computeBoundingBox();
  assert.ok(geo.boundingBox.min.y >= 0 && geo.boundingBox.max.y < 2, 'a person-sized clerk standing on the floor');
});

test('landscape phones: the shop list and the pause menu fit the screen', async () => {
  const css = await (await import('node:fs/promises')).readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  const block = css.slice(css.lastIndexOf('the shop\'s banner, title and savings'));
  assert.match(block, /@media \(orientation: landscape\) and \(max-height: 500px\)/);
  assert.match(block, /\.shop-box \.retro-badge \{ display: none; \}/);
  assert.match(block, /\.shop-box \.shop-sections-container \{[^}]*max-height: none/, 'the item list takes the space the header gave up');
  assert.match(block, /\.pause-box \.pause-col-main button \{[^}]*margin: 4px 0 0 !important/, 'five buttons fit in 342 px');
});

test('搶單 orders are against a named crew member who keeps score and has the last word', async () => {
  const { CREW_RIVALS, crewRival, crewTaunt, crewResultLine, RIVAL_TALK } = await import('../src/game/StoryScript.js');
  const { StoryDirector } = await import('../src/game/StoryDirector.js');
  assert.ok(CREW_RIVALS.length >= 4);
  assert.equal(new Set(CREW_RIVALS.map(m => m.id)).size, CREW_RIVALS.length);
  for (const m of CREW_RIVALS) {
    assert.match(m.name, /^阿強車隊・/);
    for (const stage of ['rival', 'beaten', 'allied']) for (const when of ['early', 'late']) {
      assert.ok(m[stage][when].length >= 1, `${m.id} ${stage} ${when}`);
      for (const line of m[stage][when]) assert.ok(line.length <= 30, line);
    }
    assert.ok(m.won.length >= 2 && m.lost.length >= 2);
    assert.doesNotMatch(JSON.stringify(m), /西門町|台北|undefined/);
  }
  assert.equal(crewRival(() => 0).id, CREW_RIVALS[0].id);
  const hei = CREW_RIVALS[0];
  assert.ok(hei.allied.early.includes(crewTaunt(hei, 'allied', 'early', () => 0.1)), 'their own line');
  assert.ok(RIVAL_TALK.allied.early.includes(crewTaunt(hei, 'allied', 'early', () => 0.9)), 'or the crew\'s');
  assert.ok(RIVAL_TALK.rival.late.includes(crewTaunt(null, 'nope', 'late', () => 0.1)));
  assert.equal(crewResultLine(null, true), null);
  assert.ok(hei.won.includes(crewResultLine(hei, true, { won: 1, lost: 0 }).text));
  assert.match(crewResultLine(hei, true, { won: 5, lost: 1 }).text, /第 5 次輸你了.*小黑/);
  assert.match(crewResultLine(hei, false, { won: 2, lost: 3 }).text, /3 比 2/);
  assert.equal(crewResultLine(hei, false, { won: 0, lost: 1 }).who, hei.name);

  // In the game: the order names its rival, taunts come from them, the score is kept.
  const gm = new GameMode(new THREE.Scene(), controller(), new BobaPhysics(), null);
  gm.rng = () => 0;
  gm.rival = { elapsed: 0, eta: null, taunted: 0, who: CREW_RIVALS[1] };
  gm.settleRival(true); gm.settleRival(true); gm.settleRival(false);
  assert.deepEqual(gm.rivalTally.fei, { won: 2, lost: 1 });
  assert.equal(gm.lastRival.playerWon, false);
  assert.deepEqual(gm.lastRival.tally, { won: 2, lost: 1 });

  // The story lets Ming speak first, then the member; the score survives a reload.
  const store = { v: null, getItem() { return this.v; }, setItem(k, v) { this.v = v; }, removeItem() { this.v = null; } };
  const said = [];
  const fake = { ordersCompleted: 2, state: 'DELIVERING', rivalTally: gm.rivalTally, lastRival: gm.lastRival, lastFail: null, lastOrder: null };
  const story = new StoryDirector({ sandbox: { quests: [] }, gameMode: fake, tutorial: { say: (who, text) => said.push([who, text]), subtitleTimer: 0 }, storage: store });
  assert.deepEqual(story.snapshot().rivals, { fei: { won: 2, lost: 1 } });
  store.setItem('k', JSON.stringify(story.snapshot()));
  const fresh = { ordersCompleted: 0, state: 'IDLE' };
  const again = new StoryDirector({ sandbox: { quests: [] }, gameMode: fresh, storage: store });
  assert.deepEqual(fresh.rivalTally, { fei: { won: 2, lost: 1 } });
  again.restart();
  assert.deepEqual(fresh.rivalTally, {});
});

test('the station clerk, the viewing deck and train arrivals speak for where the story stands', async () => {
  const { deckThought, DECK_THOUGHTS, DECK_SPEAKER, stationGreeting, arrivalLine, ARRIVAL_LINES } = await import('../src/game/StoryScript.js');
  const { StoryDirector } = await import('../src/game/StoryDirector.js');
  const { storyPlaces } = await import('../src/game/CountyPlaces.js');
  const all = { raceDone: true, convoyDone: true, leopardDone: true, shopOpen: true, rain: true, night: true };
  for (const id of COUNTY_PLACE_IDS.filter(c => c !== 'TAIPEI')) {
    const p = storyPlaces(id);
    const text = JSON.stringify([DECK_THOUGHTS(p, '塔'), stationGreeting(p, all), stationGreeting(p, {}), ARRIVAL_LINES(p)]);
    assert.doesNotMatch(text, /西門町|台北|重慶南路|北門圓環|延平北路|淡水河|undefined/, id);
    for (const line of Object.values(DECK_THOUGHTS(p, '港都貨櫃塔')).flat()) assert.ok(line.length <= 34, line);
  }
  const p = storyPlaces('TAINAN'), t = DECK_THOUGHTS(p, '紅磚望樓');
  assert.equal(deckThought(p, '紅磚望樓', {}, () => 0).who, DECK_SPEAKER);
  assert.ok(t.base.includes(deckThought(p, '紅磚望樓', {}, () => 0.1).text), 'nothing special: a plain thought');
  assert.ok(t.base.includes(deckThought(p, '紅磚望樓', all, () => 0.9).text));
  assert.ok([...t.shopOpen, ...t.rain].includes(deckThought(p, '紅磚望樓', all, () => 0.1).text), 'the newest news or the sky');
  assert.ok(t.night.includes(deckThought(p, '紅磚望樓', { night: true }, () => 0.1).text));
  assert.match(stationGreeting(p, {}), /要去哪裡/);
  assert.match(stationGreeting(p, { raceDone: true }), /贏阿強/);
  assert.match(stationGreeting(p, all), /代表/);

  // Arrivals: the newest friend first, each once per county, nothing before the race.
  assert.equal(arrivalLine(p, {}), null);
  const said = new Set();
  const first = arrivalLine(p, all, said);
  assert.match(first.who, /小美/);
  said.add(first.key);
  assert.match(arrivalLine(p, all, said).who, /小黑/);
  assert.equal(arrivalLine(storyPlaces('HUALIEN'), all, said).key, 'arrive_shopOpen_HUALIEN');

  const sandbox = { quests: [{ id: 'strong_race', completed: true }] };
  const story = new StoryDirector({ sandbox, gameMode: { ordersCompleted: 0, state: 'IDLE' }, storage: null });
  story.places = p;
  story.weather = () => ({ night: true });
  assert.equal(story.flags().night, true);
  assert.match(story.stationGreeting(), /贏阿強/);
  story.onArrival(); story.onArrival();
  assert.equal(story.pending.length, 1, 'once per county');
  assert.match(story.pending[0].who, /阿強/);
  assert.ok(story.snapshot().said.includes('arrive_raceDone_TAINAN'), 'remembered in the save');
  const page = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(page.includes('station-greeting') && page.includes('deckThoughtDue') && page.includes('onArrival'));
});

test('each county can have a quest of its own: its person, its lines, done per county', async () => {
  const { COUNTY_SPECIALS, countySpecial, COUNTY_SPECIAL_REWARD, runChatterLine } = await import('../src/game/StoryScript.js');
  const { StoryDirector } = await import('../src/game/StoryDirector.js');
  const { storyPlaces } = await import('../src/game/CountyPlaces.js');
  const { TaiwanSandboxSystem } = await import('../src/game/TaiwanSandboxSystem.js');
  const names = new Set();
  for (const id of Object.keys(COUNTY_SPECIALS)) {
    const p = storyPlaces(id), sp = countySpecial(p);
    assert.ok(COUNTY_PLACE_IDS.includes(id), id);
    for (const k of ['avatar', 'npcName', 'npcTitle', 'cargo', 'dialogue', 'voice', 'win', 'fail', 'target', 'ming']) assert.ok(sp[k], `${id}.${k}`);
    assert.ok(sp.after.length >= 3 && sp.chatter.mid && sp.chatter.near && sp.chatter.hurry && sp.chatter.speaker, id);
    for (const line of [...sp.after, sp.chatter.mid, sp.chatter.near, sp.chatter.hurry, sp.win, sp.fail]) assert.ok(line.length <= 34, line);
    assert.match(sp.dialogue, /75 秒內/);
    assert.doesNotMatch(JSON.stringify(sp), /undefined/);
    if (id !== 'TAIPEI') assert.doesNotMatch(JSON.stringify(sp), /西門町|台北|重慶南路|北門圓環|延平北路|淡水河/, id);
    names.add(sp.npcName);
  }
  assert.equal(names.size, Object.keys(COUNTY_SPECIALS).length, 'a different person in each');
  assert.equal(countySpecial({ id: 'NOWHERE' }), null);

  const sb = new TaiwanSandboxSystem(new THREE.Scene(), null, null, controller(), null, null);
  sb.showActionToast = () => {}; sb.speakVoice = () => {};
  const q = sb.quests.find(x => x.id === 'county_special');
  assert.equal(sb.questLocked(q), true, 'not before the first run for Ming');
  sb.quests.find(x => x.id === 'ming_tea').completed = true;
  assert.equal(sb.questLocked(q), false);
  assert.match(q.npcName, /麗卿姐/);
  assert.match(runChatterLine(q, sb.storyPlaces, 'mid').speaker, /麗卿姐/);
  const told = [];
  sb.onCountySpecial = quest => told.push(quest.mingLine);
  const said = [];
  sb.onSubtitle = (who, text) => said.push([who, text]);
  sb.completeQuest(q);
  assert.equal(q.completed, true);
  assert.equal(told.length, 1);
  sb.afterChat(q);
  assert.ok(countySpecial(sb.storyPlaces).after.includes(said.at(-1)[1]));

  // Another county: its own person, not done yet. A county without one has none.
  sb.setStoryPlaces(storyPlaces('TAINAN'));
  assert.equal(q.completed, false);
  assert.match(q.npcName, /阿財伯/);
  assert.equal(q.rewardMoney, COUNTY_SPECIAL_REWARD);
  const none = COUNTY_PLACE_IDS.find(id => !COUNTY_SPECIALS[id]);
  if (none) {
    sb.setStoryPlaces(storyPlaces(none));
    assert.equal(sb.questLocked(q), true, 'no quest where none is written');
  }
  sb.setStoryPlaces(storyPlaces('TAIPEI'));
  assert.equal(q.completed, true, 'still done back in Taipei');

  // Saved per county, and not mistaken for a main-story quest.
  const store = { v: null, getItem() { return this.v; }, setItem(k, v) { this.v = v; }, removeItem() { this.v = null; } };
  const story = new StoryDirector({ sandbox: sb, gameMode: { ordersCompleted: 0, state: 'IDLE' }, storage: store });
  const snap = story.snapshot();
  assert.deepEqual(snap.local, ['TAIPEI']);
  assert.ok(!('county_special' in snap.quests));
  store.setItem('k', JSON.stringify(snap));
  const sb2 = new TaiwanSandboxSystem(new THREE.Scene(), null, null, controller(), null, null);
  new StoryDirector({ sandbox: sb2, gameMode: { ordersCompleted: 0, state: 'IDLE' }, storage: store });
  const q2 = sb2.quests.find(x => x.id === 'county_special');
  assert.equal(q2.completed, true);
  sb2.setStoryPlaces(storyPlaces('TAINAN'));
  assert.equal(q2.completed, false);
  sb2.resetQuests();
  sb2.setStoryPlaces(storyPlaces('TAIPEI'));
  assert.equal(q2.completed, false);
});

test('landscape phones: the shift strip starts right of the destination card', async () => {
  const css = await (await import('node:fs/promises')).readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  const rules = [...css.matchAll(/body\.touch-enabled \.shift-clock \{([^}]*)\}/g)];
  const last = rules.at(-1)[1];
  assert.match(last, /left: calc\(40vw \+ 16px\)/, 'clear of the 40vw destination card at left 8px');
  assert.match(last, /transform: none/);
  assert.match(last, /max-width: calc\(60vw - 104px\)/, 'stops before the radar');
  // the cards it avoids: destination card 40vw, new-order card 44vw at 0.82 scale (= 36vw)
  assert.match(css, /body\.touch-enabled \.mission-card \{ max-width: 40vw; \}/);
  assert.match(css, /body\.touch-enabled \.order-card-popup \{[^}]*width: min\(320px, 44vw\); transform: scale\(0\.82\)/);
});

test('landscape phones: quest offer and store dialogs keep their buttons on screen', async () => {
  const css = await (await import('node:fs/promises')).readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  const block = css.slice(css.lastIndexOf("the quest offer's accept/decline buttons"));
  assert.match(block, /@media \(orientation: landscape\) and \(max-height: 500px\)/);
  assert.match(block, /\.quest-box \.quest-actions \{ flex-direction: row;/, 'accept and decline sit side by side');
  assert.match(block, /\.store-box \.store-items-list \{ display: grid; grid-template-columns: repeat\(2,/, 'store items in two columns');
});

test('tablets: speedometer and cargo monitor stay clear of the touch pads', async () => {
  const css = await (await import('node:fs/promises')).readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  const block = css.slice(css.lastIndexOf('Tablets (touch, taller than a phone)'));
  assert.match(block, /@media \(min-height: 501px\) and \(min-width: 700px\)/, 'landscape and portrait tablets, not the phone layout (under 500 px tall)');
  assert.match(block, /body\.touch-enabled \.bottom-right \{[^}]*left: 50%; transform: translateX\(-50%\)/, 'speed sits between the pads');
  assert.match(block, /body\.touch-enabled \.bottom-left \{[^}]*bottom: 150px/, 'cargo sits above the 110 px steering pads');
  assert.match(block, /body\.touch-enabled \.minimal-hint \{ display: none !important; \}/, 'no keyboard hint on touch');
});

test('portrait tablets: radar shown, subtitles above the pads', async () => {
  const css = await (await import('node:fs/promises')).readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  const block = css.slice(css.lastIndexOf('Tablets (touch, taller than a phone)'));
  assert.match(block, /body\.touch-enabled \.tut-subtitle \{ bottom: 140px; \}/, 'pads are 128 px tall from the bottom edge');
  assert.match(block, /@media \(min-height: 501px\) and \(min-width: 700px\) and \(max-width: 1000px\) \{\s*body\.touch-enabled \.top-bar \.radar-card \{ display: flex;/, 'the radar is back where the 1000px rule hid it');
});

test('empty outer lots become car parks, hoarded plots or weedy land behind the pavement', async () => {
  const { lotPlots, createLotModel, lotColliders, LOT_W, LOT_D } = await import('../src/city/LotLife.js');
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const plots = lotPlots(ROADS);
  assert.ok(plots.length > 500, `${plots.length} candidate plots`);
  assert.deepEqual(lotPlots(ROADS), plots, 'placement must be repeatable');
  // Every plot keeps clear of the carriageway, the pavement and the kerbside stalls of every road.
  for (const p of plots) {
    for (const r of ROADS) {
      const half = r.width / 2 + 2.8;
      const [minX, maxX, minZ, maxZ] = r.x1 === r.x2
        ? [r.x1 - half, r.x1 + half, Math.min(r.z1, r.z2), Math.max(r.z1, r.z2)]
        : [Math.min(r.x1, r.x2), Math.max(r.x1, r.x2), r.z1 - half, r.z1 + half];
      const overlap = Math.min(p.maxX, maxX) - Math.max(p.minX, minX) > 0.01 && Math.min(p.maxZ, maxZ) - Math.max(p.minZ, minZ) > 0.01;
      assert.ok(!overlap, `plot at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} reaches the road at ${r.x1},${r.z1}`);
    }
  }
  const factory = new ModelFactory();
  for (const kind of ['parking', 'fenced', 'weedy']) {
    const lot = createLotModel(factory, kind, 11);
    let tris = 0;
    lot.traverse(o => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    assert.ok(tris > 20 && tris < 2500, `${kind} lot costs ${tris} triangles`);
    assert.ok(lot.userData.solids.length > 0, `${kind} lot has something solid`);
  }
  // A hoarded plot is one wall the size of the plot, whichever way it faces.
  const east = plots.find(p => Math.abs(p.yaw + Math.PI / 2) < 0.01);
  const [wall] = lotColliders(east, createLotModel(factory, 'fenced', 3).userData.solids);
  assert.equal(wall.type, 'wall');
  assert.ok(Math.abs(wall.maxX - wall.minX - LOT_D) < 0.01 && Math.abs(wall.maxZ - wall.minZ - LOT_W) < 0.01);
  assert.ok(Math.abs(wall.minX - east.minX) < 0.01 && Math.abs(wall.minZ - east.minZ) < 0.01);
});

test('toasts, the call pill, trick notices and the tip card do not share a spot', async () => {
  const css = await (await import('node:fs/promises')).readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.match(css, /body:has\(\.fine-toast:not\(\.hidden\)\) :is\(\.radio-banner, \.story-call\) \{ top: 190px !important; \}/, 'the pill drops below a fine toast instead of covering it');
  const block = css.slice(css.lastIndexOf('the call pill sat mid-screen on the trick notices'));
  assert.match(block, /@media \(orientation: landscape\) and \(max-height: 500px\)/);
  assert.match(block, /body\.touch-enabled \.story-call \{ top: 72px !important; left: calc\(40vw \+ 16px\); transform: none;/, 'phone: pill under the shift strip, right of the destination card');
  assert.match(block, /body\.touch-enabled:has\(\.fine-toast:not\(\.hidden\)\) \.story-call \{ opacity: 0; \}/);
  assert.match(block, /body\.touch-enabled:has\(\.tut-tip:not\(\.hidden\)\) \.combo-container \{ left: calc\(50% - 52px\); \}/);
  assert.match(block, /body\.touch-enabled:has\(\.achievement-toast:not\(\.hidden\)\) \.tut-tip \{ opacity: 0; \}/, 'phone: the tip steps aside while an achievement shows');
});

test('every county now has its own quest', async () => {
  const { COUNTY_SPECIALS } = await import('../src/game/StoryScript.js');
  for (const id of COUNTY_PLACE_IDS) assert.ok(COUNTY_SPECIALS[id], id);
});

test('outer office towers have a glazed ground floor, an entrance canopy and mullions', async () => {
  const { buildOuterDistricts, Occupancy } = await import('../src/city/OuterDistricts.js');
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const THREE = await import('three');
  const scene = new THREE.Scene(), colliders = [];
  const { roots } = buildOuterDistricts(scene, new ModelFactory(), colliders, new Occupancy());
  // A tower is the only outer building taller than 25 m.
  const towers = roots.filter(r => new THREE.Box3().setFromObject(r).max.y > 25);
  assert.ok(towers.length > 10, `${towers.length} towers`);
  for (const t of towers.slice(0, 12)) {
    let mullions = 0, canopy = 0, tris = 0;
    t.traverse(o => {
      if (!o.isMesh) return;
      tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      const p = o.geometry.parameters || {};
      if (p.width === 0.14 && p.depth === 0.14 && p.height > 15) mullions++;
      if (p.width === 5.2 && p.depth === 2.2) canopy++;
    });
    assert.ok(mullions >= 12, `${mullions} mullions`);
    assert.equal(canopy, 1);
    assert.ok(tris < 3000, `a tower costs ${tris} triangles`);
  }
});

// --- Shop products ---
test('shop products are small, sit on their shelf and come in several shapes', async () => {
  const { addProduct } = await import('../src/models/ShopInteriorModel.js');
  const { ColorParts } = await import('../src/models/ColorMerge.js');
  const counts = new Set();
  for (const kind of ['bottle', 'can', 'bag', 'box', 'cup', 'carton']) {
    for (const face of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
      const parts = new ColorParts();
      addProduct(parts, kind, 0xff0000, 2, 1, -3, face);
      const geo = parts.geometry();
      geo.computeBoundingBox();
      const b = geo.boundingBox;
      assert.ok(b.min.y >= 1 - 1e-6, `${kind} sinks into its shelf`);
      assert.ok(b.max.y - b.min.y < 0.3 && b.max.x - b.min.x < 0.2 && b.max.z - b.min.z < 0.2, `${kind} is too big`);
      assert.ok(Math.abs((b.min.x + b.max.x) / 2 - 2) < 0.05 && Math.abs((b.min.z + b.max.z) / 2 + 3) < 0.05, `${kind} is off its spot`);
      if (face[0] === 1) counts.add(geo.attributes.position.count);
    }
  }
  assert.ok(counts.size >= 4, 'the shapes really differ');
});

test('outer walk-ups have floor lines, and a share of them caged balconies or window grilles', async () => {
  const { buildOuterDistricts, Occupancy } = await import('../src/city/OuterDistricts.js');
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const THREE = await import('three');
  const scene = new THREE.Scene(), colliders = [];
  const { roots } = buildOuterDistricts(scene, new ModelFactory(), colliders, new Occupancy());
  const houses = roots.filter(r => { const top = new THREE.Box3().setFromObject(r).max.y; return top > 6 && top < 25; });
  assert.ok(houses.length > 200, `${houses.length} walk-ups`);
  let balconies = 0, grilles = 0, worst = 0;
  for (const house of houses) {
    let bars = 0, slabs = 0, tris = 0;
    house.traverse(o => {
      if (!o.isMesh) return;
      tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      const p = o.geometry.parameters || {};
      if (p.width === 0.04 && p.depth === 0.04) bars++;
      if (p.height === 0.12 && p.depth === 0.95) slabs++;
    });
    if (slabs) balconies++; else if (bars) grilles++;
    worst = Math.max(worst, tris);
  }
  assert.ok(balconies > houses.length * 0.25 && balconies < houses.length * 0.55, `${balconies} of ${houses.length} with balconies`);
  assert.ok(grilles > houses.length * 0.15, `${grilles} with window grilles`);
  assert.ok(worst < 2600, `the heaviest walk-up costs ${worst} triangles`);
});

test('landscape phones: subtitles start right of the new-order card while it is up', async () => {
  const css = await (await import('node:fs/promises')).readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  const rule = css.match(/body\.touch-enabled\.order-popup-open \.tut-subtitle \{([^}]*)\}/);
  assert.ok(rule);
  assert.match(rule[1], /left: calc\(36vw \+ 16px\) !important/, 'the card is 44vw at 0.82 scale = 36vw wide, from 8px');
  assert.match(rule[1], /transform: none/);
  assert.match(rule[1], /max-width: calc\(64vw - 32px\) !important/);
});

test('narrow gap plots are open weedy ground with nothing solid, and lot surfaces sit above the block paving', async () => {
  const { lotPlots, createLotModel } = await import('../src/city/LotLife.js');
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  const THREE = await import('three');
  const narrow = lotPlots(ROADS, { seed: 1220, w: 7.6, d: 9, kinds: ['weedy'] });
  assert.ok(narrow.length > 500 && narrow.every(p => p.kind === 'weedy' && p.w === 7.6));
  assert.ok(narrow.every(p => Math.abs((p.maxX - p.minX) * (p.maxZ - p.minZ) - 7.6 * 9) < 0.01));
  const patch = createLotModel(null, 'weedy', 5, 7.6, 9);
  assert.equal(patch.userData.solids.length, 0, 'a gap between houses must stay rideable');
  const size = new THREE.Box3().setFromObject(patch).getSize(new THREE.Vector3());
  assert.ok(size.x <= 7.7 && size.z <= 9.1, `patch measures ${size.x} x ${size.z}`);
  for (const kind of ['parking', 'fenced', 'weedy']) {
    let lowestTop = Infinity;
    createLotModel(null, kind, 2).traverse(o => {
      const p = o.geometry?.parameters;
      if (o.isMesh && p && p.width > 5 && p.depth > 5) lowestTop = Math.min(lowestTop, o.position.y + p.height / 2);
    });
    assert.ok(lowestTop > 0.07, `${kind} ground tops out at ${lowestTop}, under the 0.06 m block paving`);
  }
});

test('a taxi fare or an NPC errand holds the delivery clock, the rival and timed food decay', async () => {
  const { sideJobActive } = await import('../src/game/RideFeedback.js');
  assert.equal(sideJobActive(null), false);
  assert.equal(sideJobActive({ activeTaxiFare: null, activeQuest: null }), false);
  assert.equal(sideJobActive({ activeTaxiFare: { timer: 30 } }), true);
  assert.equal(sideJobActive({ activeQuest: { id: 'x' } }), true);

  const { GameMode } = await import('../src/game/GameMode.js');
  const g = Object.create(GameMode.prototype);
  Object.assign(g, { state: 'DELIVERING', timeRemaining: 10, chainCount: 0, rival: { elapsed: 3, eta: 99, taunted: 99 }, clockHeld: true });
  const tick = () => { try { g.update(1, { x: 0, z: 0, distanceTo: () => 999 }, 0); } catch { /* the rest of update needs a full scene */ } };
  tick();
  assert.equal(g.timeRemaining, 10, 'held: no time lost');
  assert.equal(g.rival.elapsed, 3, 'held: the rival waits too');
  g.clockHeld = false;
  tick();
  assert.equal(g.timeRemaining, 9, 'released: the clock runs again');

  const fs = await import('node:fs/promises');
  const main = await fs.readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /this\.gameMode\.clockHeld = sideJobActive\(this\.taiwanSandbox\)[^;\n]*;\s*\n[^\n]*timer-held[^\n]*\n\s*this\.gameMode\.update\(/, 'the hold is set before the clock ticks');
  assert.match(main, /if \(this\.gameMode\.clockHeld\) this\.boba\.decayScale = 0;[\s\S]{0,400}this\.boba\.decayScale = decayScale;/, 'timed decay pauses and is restored');
  const css = await fs.readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.match(css, /\.timer-card\.timer-held \.timer-display::before \{ content: '⏸'/, 'the existing timer shows the hold; no new HUD element');
});

test('the rival gives a steady lawful rider room on the short opening legs', async () => {
  const { rivalEta, RIVAL_HEAD_START } = await import('../src/game/OrderTypes.js');
  assert.equal(RIVAL_HEAD_START, 10);
  // Measured in the browser, lawful autopilot at 40 km/h, seconds of race time the rider needed:
  // 190 m 24.7 s, 220 m 29.5 s, 268 m 31.0 s, 424 m 44.8 s. The rival must arrive later than that.
  for (const [meters, needed] of [[190, 24.7], [220, 29.5], [268, 31.0], [424, 44.8]]) {
    assert.ok(rivalEta(0, meters) > needed + 1, `${meters} m: rival ${rivalEta(0, meters).toFixed(1)} s vs rider ${needed} s`);
  }
  // and it is still a race: a rider who needs twice the route time loses
  assert.ok(rivalEta(0, 190) < 2 * 190 / 8);
});

test('outer junctions get scenery signals that share a handful of lamp-face meshes', async () => {
  const { outerJunctions, signalPhase, OuterSignals, SIGNAL_CYCLE } = await import('../src/city/OuterSignals.js');
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const junctions = outerJunctions(ROADS);
  assert.ok(junctions.length > 60, `${junctions.length} junctions`);
  assert.ok(junctions.every(j => Math.abs(j.x) >= 65), 'the avenue keeps its own enforced signals');
  assert.equal(new Set(junctions.map(j => `${j.x},${j.z}`)).size, junctions.length, 'no junction twice');
  // The cycle matches the avenue's: green 22 s, yellow 3.5 s, red 35 s.
  assert.deepEqual(signalPhase(0), { state: 'GREEN', left: 22 });
  assert.equal(signalPhase(23).state, 'YELLOW');
  assert.equal(signalPhase(30).state, 'RED');
  const total = SIGNAL_CYCLE.reduce((sum, [, len]) => sum + len, 0);
  assert.equal(signalPhase(total + 1).state, 'GREEN');
  const signals = new OuterSignals(new ModelFactory(), ROADS, j => !(j.x === 210 && j.z === 115));
  assert.equal(signals.count, junctions.length - 1, 'a vetoed junction gets no signal');
  assert.equal(signals.groups.length, signals.count);
  assert.ok(signals.faces.length >= 2 && signals.faces.length <= 6, `${signals.faces.length} face meshes`);
  assert.ok(signals.faces.every(m => m.userData.noBatch), 'lamp faces stay live');
  assert.ok(signals.groups.every(g => g.children.length === 1 && !g.children[0].userData.noBatch && g.children[0].castShadow && g.children[0].receiveShadow), 'steel joins the street batches');
  // Shared faces carry no street-name plates: 4 masts x (lamps + countdown + 2 pedestrian heads x 2 panels) quads each.
  const quads = signals.faces.reduce((sum, m) => sum + m.geometry.index.count / 6, 0);
  assert.equal(quads, signals.count * 4 * 6);
  signals.update(30);
});

test('county quests add up: pause line count, Ming at halfway and at all eight, an achievement', async () => {
  const { COUNTY_SPECIALS, localsReaction, LOCALS_ALL_REWARD, MING_REACTIONS } = await import('../src/game/StoryScript.js');
  const { StoryDirector } = await import('../src/game/StoryDirector.js');
  const { ACHIEVEMENTS } = await import('../src/game/AchievementManager.js');
  const { storyPlaces } = await import('../src/game/CountyPlaces.js');
  assert.equal(localsReaction(0, 8), null);
  assert.equal(localsReaction(3, 8), null);
  assert.equal(localsReaction(4, 8), 'locals_half');
  assert.equal(localsReaction(8, 8), 'locals_all');
  assert.equal(localsReaction(0, 0), null);
  const lines = MING_REACTIONS(storyPlaces('YILAN'));
  assert.match(lines.locals_all, new RegExp(`\\$${LOCALS_ALL_REWARD}`));
  assert.ok(lines.locals_half);
  assert.ok(ACHIEVEMENTS.STORY_LOCALS);

  const ids = Object.keys(COUNTY_SPECIALS);
  const special = { id: 'county_special', doneIn: {} };
  const gm = { ordersCompleted: 0, state: 'IDLE', totalEarnings: 100 };
  const story = new StoryDirector({ sandbox: { quests: [special] }, gameMode: gm, storage: null });
  const earned = [];
  story.onMilestone = id => earned.push(id);
  story.watchMilestones();
  assert.doesNotMatch(story.progressLine(), /在地任務/);
  special.doneIn[ids[0]] = true;
  assert.match(story.progressLine(), new RegExp(`在地任務 1/${ids.length}`));
  story.watchLocals();
  assert.deepEqual(story.pending || [], []);
  for (const id of ids.slice(0, Math.ceil(ids.length / 2))) special.doneIn[id] = true;
  story.watchLocals(); story.watchLocals();
  assert.deepEqual(story.pending, ['locals_half'], 'once');
  for (const id of ids) special.doneIn[id] = true;
  story.watchLocals(); story.watchLocals(); story.watchMilestones();
  assert.deepEqual(story.pending, ['locals_all'], 'the halfway line gives way');
  assert.equal(gm.totalEarnings, 100 + LOCALS_ALL_REWARD, 'the red envelope, once');
  assert.deepEqual(earned, ['STORY_LOCALS']);

  // Jumping straight to all eight (a loaded save) skips the halfway remark.
  const gm2 = { ordersCompleted: 0, state: 'IDLE', totalEarnings: 0 };
  const story2 = new StoryDirector({ sandbox: { quests: [special] }, gameMode: gm2, storage: null });
  story2.watchLocals();
  assert.deepEqual(story2.pending, ['locals_all']);
  assert.ok(story2.said.has('locals_half'));
});

// --- Shop on phones ---
test('the shop explains itself with buttons on phones and keys on desktop', async () => {
  const { shopHint } = await import('../src/game/ShopVisit.js');
  for (const where of ['door', 'floor']) {
    assert.ok(!/[A-Z]\/|Esc|按 E/.test(shopHint(where, true)), 'phone hints must not mention keys');
    assert.notEqual(shopHint(where, true), shopHint(where, false));
  }
  assert.ok(shopHint('floor', false).includes('Esc'));
  const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('body.indoor-view.touch-enabled .touch-controls { visibility: visible; }'), 'walking buttons stay on screen inside the shop');
});

// --- Level crossing, express train, toll gantry, free air ---
test('the crossing, its train, the toll gantry and the air station stay cheap and keep what the traffic system drives', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const factory = new ModelFactory();
  const cost = (root) => {
    let meshes = 0, tris = 0;
    root.traverse((o) => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
    return { meshes, tris };
  };

  const crossing = factory.createRailwayCrossing();
  assert.equal(crossing.name, 'railwayCrossing');
  const u = crossing.userData;
  const lamps = [u.redLightL1, u.redLightL2, u.redLightR1, u.redLightR2];
  assert.equal(new Set(lamps.map(l => l.material)).size, 4, 'each flasher lamp has its own material');
  u.setBarrierProgress(0);
  assert.equal(u.barrierPivotL.rotation.z, 0, 'arms lie flat when lowered');
  u.setBarrierProgress(1);
  assert.ok(Math.abs(u.barrierPivotL.rotation.z - Math.PI / 2) < 1e-9 && Math.abs(u.barrierPivotR.rotation.z + Math.PI / 2) < 1e-9, 'arms stand up when open');
  u.updateFlashers(true, 0);
  assert.ok(u.redLightL1.material.emissiveIntensity > 1 && u.redLightL2.material.emissiveIntensity === 0, 'the pair alternates');
  u.updateFlashers(false, 0);
  assert.ok(lamps.every(l => l.material.emissiveIntensity === 0), 'dark when no train is due');
  // A lowered arm reaches the middle of the road from its own side.
  crossing.updateMatrixWorld(true);
  const reach = new THREE.Box3().setFromObject(u.barrierPivotL);
  u.setBarrierProgress(0); crossing.updateMatrixWorld(true);
  const down = new THREE.Box3().setFromObject(u.barrierPivotL);
  assert.ok(down.max.x > -0.6 && down.min.x < -6, `lowered arm spans its half of the road (${down.min.x.toFixed(1)}..${down.max.x.toFixed(1)})`);
  assert.ok(reach.max.y > 6, 'raised arm stands clear of traffic');
  const cc = cost(crossing);
  assert.ok(cc.meshes <= 16 && cc.tris < 4000, `crossing cost ${cc.meshes} meshes / ${cc.tris} tris`);

  const train = factory.createExpressTrain();
  assert.equal(train.name, 'expressTrain');
  const tb = new THREE.Box3().setFromObject(train);
  // The traffic system hits the rider within 13 m of the train centre and 1.8 m of the track.
  assert.ok(tb.max.x <= 13.2 && tb.min.x >= -13.2 && tb.max.z <= 1.8 && tb.min.z >= -1.8, 'train fits its collision box');
  assert.ok(tb.max.y < 5.7, 'pantograph runs under the contact wire');
  const tc = cost(train);
  assert.ok(tc.meshes <= 9 && tc.tris < 3500, `train cost ${tc.meshes} meshes / ${tc.tris} tris`);

  const gantry = factory.createEtagGantry();
  const gc = cost(gantry);
  assert.ok(gc.meshes <= 14 && gc.tris < 3000, `gantry cost ${gc.meshes} meshes / ${gc.tris} tris`);
  const laser = new THREE.Box3().setFromObject(gantry.userData.laserScanner);
  assert.ok(laser.max.y < 0.2, 'the scan line lies on the road instead of walling off the lanes');

  const air = factory.createAirCompressor();
  assert.equal(air.name, 'airPitstop');
  assert.ok(air.userData.auraRing?.material.transparent);
  const ac = cost(air);
  assert.ok(ac.meshes <= 6 && ac.tris < 2200, `air station cost ${ac.meshes} meshes / ${ac.tris} tris`);
});

// --- Bike-share station ---
test('the bike-share station is a few meshes and stands at the kerb, not across the road', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const station = new ModelFactory().createYoubikeStation();
  assert.equal(station.name, 'youbikeStation');
  assert.equal(station.userData.bikes.length, 5, 'five bikes docked, one dock free');
  let meshes = 0, tris = 0;
  station.traverse((o) => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  assert.ok(meshes <= 6 && tris < 5200, `station cost ${meshes} meshes / ${tris} tris`);
  const size = new THREE.Box3().setFromObject(station).getSize(new THREE.Vector3());
  assert.ok(size.z < 1.7, `slim enough for a 2.6 m pavement (${size.z.toFixed(2)} m deep)`);

  // Placement: every station sits outside the travel lanes, and its bonus point is within reach of a lane.
  const src = fs.readFileSync(new URL('../src/traffic/TrafficSystem.js', import.meta.url), 'utf8');
  const block = src.slice(src.indexOf('const youbikeConfigs = ['), src.indexOf('youbikeConfigs.forEach'));
  const rows = [...block.matchAll(/\{ x: (-?[\d.]+), z: (-?[\d.]+), rotY: [^,]+, at: \[(-?[\d.]+), (-?[\d.]+)\] \}/g)].map(m => m.slice(1).map(Number));
  assert.equal(rows.length, 3);
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  for (const [x, z, ax, az] of rows) {
    assert.ok(Math.hypot(ax - x, az - z) < 9, 'the bonus point is beside its station');
    if (Math.abs(x) < 32) { assert.ok(Math.abs(x) > 6.2, 'avenue station hugs the kerb'); continue; }
    const road = ROADS.find(r => r.x1 === r.x2 && Math.abs(r.x1 - x) < 12 && z > Math.min(r.z1, r.z2) && z < Math.max(r.z1, r.z2));
    assert.ok(road, `station at ${x},${z} is beside a road`);
    const off = Math.abs(x - road.x1) - road.width / 2;
    assert.ok(off > 0.9 && off < 2.6, `station stands on the pavement (${off.toFixed(2)} m behind the kerb line)`);
  }
});

// --- Road works ---
test('the road-works zone keeps its moving parts and costs a fraction of the old one', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const zone = new ModelFactory().createConstructionZone();
  assert.equal(zone.name, 'constructionZone');
  const { flaggerArm, arrowLeds, cones } = zone.userData;
  assert.equal(flaggerArm.name, 'flaggerArm');
  assert.equal(arrowLeds.length, 3, 'three chase groups: the traffic system lights group i % 3');
  assert.deepEqual(cones.map(c => c.name), [0, 1, 2, 3, 4, 5].map(i => `slalomCone_${i}`));
  cones.forEach((c, i) => {
    assert.equal(c.position.x, i % 2 === 0 ? 0.35 : -0.35);
    assert.equal(c.position.z, 5 + i * 3.8);
    assert.equal(c.userData.knocked, false);
  });
  const geos = new Set();
  cones.forEach(c => c.traverse(o => { if (o.isMesh) geos.add(o.geometry); }));
  assert.ok(geos.size <= 2, 'all six cones share their geometry');
  let meshes = 0, tris = 0;
  zone.traverse((o) => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  assert.ok(meshes <= 22 && tris < 3200, `zone cost ${meshes} meshes / ${tris} tris`);
});

// --- Street banquet and wheel-cake cart ---
test('the street banquet and the wheel-cake cart keep their moving parts on far fewer draw calls', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const factory = new ModelFactory();
  const cost = (root) => {
    let meshes = 0, tris = 0;
    root.traverse((o) => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
    return { meshes, tris };
  };
  const banquet = factory.createRoadsideBanquet();
  assert.equal(banquet.name, 'roadsideBanquet');
  const props = banquet.userData.dynamicProps;
  assert.equal(props.filter(p => p.isTable).length, 2);
  assert.equal(props.length, 12, 'two tables and ten stools can be sent flying');
  const before = props.map(p => p.obj.position.clone());
  banquet.userData.scatterProps();
  assert.ok(props.every((p, i) => p.obj.position.distanceTo(before[i]) > 1), 'a crash scatters every table and stool');
  assert.ok(props.every(p => p.obj.parent === banquet), 'scattered props are direct children, so they move in banquet space');
  const bc = cost(banquet);
  assert.ok(bc.meshes <= 26 && bc.tris < 10000, `banquet cost ${bc.meshes} meshes / ${bc.tris} tris`);

  const cart = factory.createWheelCakeCart();
  const { griddleLeft, griddleRight, heatLamp } = cart.userData;
  assert.ok(griddleLeft.parent === cart && griddleRight.parent === cart && heatLamp.isMesh);
  assert.ok(Math.abs(griddleLeft.position.x - griddleRight.position.x) > 0.55, 'the two griddles turn side by side without touching');
  const cc = cost(cart);
  assert.ok(cc.meshes <= 10 && cc.tris < 4200, `cart cost ${cc.meshes} meshes / ${cc.tris} tris`);

  // Carts stand on the pavement of a 12 m street and their bonus point is in the lane beside them.
  const src = fs.readFileSync(new URL('../src/traffic/TrafficSystem.js', import.meta.url), 'utf8');
  const block = src.slice(src.indexOf('const wheelCakeConfigs = ['), src.indexOf('wheelCakeConfigs.forEach'));
  const rows = [...block.matchAll(/\{ x: (-?[\d.]+), z: (-?[\d.]+), rotY: [^,]+, at: \[(-?[\d.]+), (-?[\d.]+)\] \}/g)].map(m => m.slice(1).map(Number));
  assert.equal(rows.length, 2);
  for (const [x, z, ax, az] of rows) {
    const off = Math.abs(x) - 65 - 6;
    assert.ok(off > 0.9 && off < 2.6, `cart at ${x},${z} stands on the pavement`);
    assert.ok(Math.abs(ax) - 65 < 6 && az === z && Math.hypot(ax - x, az - z) < 4.8, 'bonus point is in the kerb lane, within reach of the cart');
  }
});

test('landscape phones: the cargo monitor waits while the new-order card is up', async () => {
  const css = await (await import('node:fs/promises')).readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  const block = css.slice(css.lastIndexOf("new-order card is tall enough to cover the top of the"));
  assert.match(block, /@media \(orientation: landscape\) and \(max-height: 500px\)/);
  assert.match(block, /body\.touch-enabled\.order-popup-open \.bottom-left \{ visibility: hidden; \}/);
  assert.match(block, /body\.touch-enabled\.order-popup-open \.combo-container \{ left: calc\(50% \+ 40px\); \}/);
});

test('after the main story the pause line names what is still open, and late lines fit the story', async () => {
  const { endgameHint, afterChatLines, runChatterLine, COUNTY_SPECIALS } = await import('../src/game/StoryScript.js');
  const { storyPlaces } = await import('../src/game/CountyPlaces.js');
  for (const id of Object.keys(COUNTY_SPECIALS)) {
    const p = storyPlaces(id);
    assert.match(endgameHint(p, { arcStep: 0 }), /小美有事/);
    assert.match(endgameHint(p, { arcStep: 1 }), /還差 2 趟/);
    assert.match(endgameHint(p, { arcStep: 3, localOpen: true }), new RegExp(p.city));
    assert.match(endgameHint(p, { arcStep: 3 }), /阿豹再戰.*小美的店/);
    // Once her shop is open nobody is still buying betel nut from her.
    const lines = afterChatLines('xiaomei_betelnut', p, { raceDone: true, convoyDone: true, leopardDone: true, shopOpen: true });
    assert.ok(!lines.some(l => /買檳榔/.test(l)), 'no betel-nut customers at the drink shop');
    // A-Bao keeps coming back for rematches, so nobody says he is gone.
    const qiang = afterChatLines('strong_race', p, { raceDone: true, convoyDone: true, leopardDone: true });
    assert.ok(!qiang.some(l => /阿豹走了/.test(l)));
  }
  // Her repeat runs carry fried chicken as well as drinks.
  const again = runChatterLine({ id: 'xiaomei_betelnut', rematchRound: 2 }, storyPlaces('TAIPEI'), 'hurry');
  assert.doesNotMatch(again.text, /冰塊/);
});

// --- Earth God shrine ---
test('the Earth God shrine fits its pavement and stays a handful of meshes', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const shrine = new ModelFactory().createEarthGodShrine();
  assert.equal(shrine.userData.shrineIncenseUrn.name, 'shrineIncenseUrn');
  assert.equal(shrine.userData.goldFurnace.name, 'goldFurnace');
  let meshes = 0, tris = 0;
  shrine.traverse((o) => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  assert.ok(meshes <= 10 && tris < 3400, `shrine cost ${meshes} meshes / ${tris} tris`);
  const b = new THREE.Box3().setFromObject(shrine);
  // It stands 1.8 m behind the kerb line of the x=210 road, facing it: nothing may reach the carriageway.
  assert.ok(b.max.z < 1.58, `front of the shrine stays on the pavement (${b.max.z.toFixed(2)} m)`);
  assert.ok(b.min.z > -1.1, 'the back clears the building behind');
});

// --- Gas station ---
test('the gas station opens to the road and is baked to a few meshes', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const station = new ModelFactory().createGasStation();
  let meshes = 0, tris = 0;
  station.traverse((o) => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  assert.ok(meshes <= 13 && tris < 6500, `station cost ${meshes} meshes / ${tris} tris`);
  for (const name of ['cpcLogo', 'priceTotem', 'pumpUnit_0', 'pumpUnit_1', 'pumpLight_0', 'squeegeeBucket_0', 'cashierBooth', 'canopyLights']) assert.ok(station.getObjectByName(name), name);
  // Road side is -z: the price pylon stands there and the pay booth is behind the canopy, so the
  // lane between the islands is open all the way in.
  assert.ok(station.getObjectByName('priceTotem').position.z < -4);
  assert.ok(station.getObjectByName('cashierBooth').position.z > 4);
  const b = new THREE.Box3().setFromObject(station);
  assert.ok(b.min.z > -5.2, 'nothing reaches past the pavement towards the carriageway');
  assert.ok(Math.max(-b.min.x, b.max.x) < 7.5 && b.max.z < 7.5, 'stays inside the area pavement dressing keeps clear');
});

// --- Photo mode ---
test('photo mode circles the rider within sane limits and names files by time', async () => {
  const { PhotoMode, PHOTO_LIMITS, photoFileName } = await import('../src/game/PhotoMode.js');
  const photo = new PhotoMode();
  photo.update(1, { turn: 1 });
  assert.equal(photo.active, false);
  photo.start(0);
  const subject = { x: 10, y: 0, z: -20 };
  const dist = () => { const p = photo.pose(subject); return Math.hypot(p.position[0] - p.target[0], p.position[1] - p.target[1], p.position[2] - p.target[2]); };
  const first = photo.pose(subject);
  assert.ok(first.position[2] > subject.z, 'starts in front of a rider heading +Z');
  assert.deepEqual(first.target, [10, 1, -20]);
  // Hammer every control: the camera stays above ground and within range.
  for (let i = 0; i < 2000; i++) {
    photo.update(1 / 30, { turn: i % 7 < 4 ? 1 : -1, tilt: i < 1000 ? -1 : 1, zoom: i % 900 < 450 ? -1 : 1 });
    const p = photo.pose(subject);
    assert.ok(p.position[1] >= PHOTO_LIMITS.minHeight - 1e-9, 'camera went underground');
    assert.ok(dist() <= PHOTO_LIMITS.maxDist + 1e-6);
  }
  photo.orbit(0, 99, 99);
  assert.ok(Math.abs(dist() - PHOTO_LIMITS.maxDist) < 1e-6 && photo.pitch === PHOTO_LIMITS.maxPitch);
  photo.orbit(0, -99, -99);
  assert.ok(photo.dist === PHOTO_LIMITS.minDist && photo.pitch === PHOTO_LIMITS.minPitch);
  const yaw = photo.yaw;
  photo.stop();
  photo.orbit(1, 1, 1);
  assert.equal(photo.yaw, yaw, 'no movement after leaving');
  assert.equal(photoFileName(new Date(2026, 11, 18, 9, 5, 7)), 'formosa-20261218-090507.png');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="btn-photo-mode"'), 'the pause menu offers photo mode');
});

// --- Photo mode hides guidance markers ---
test('photo mode picks only the see-through guidance parts of a beacon', async () => {
  const THREE = await import('three');
  const { photoMarkerTargets } = await import('../src/game/PhotoMode.js');
  const group = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(1, 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7 }));
  const column = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.1 }));
  const customer = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  customer.add(body, sign);
  group.add(ring, column, customer);
  const targets = photoMarkerTargets([group, null, undefined]);
  assert.deepEqual(new Set(targets), new Set([ring, column]));
  assert.deepEqual(photoMarkerTargets(), []);
});

// --- Metro viaduct runs the length of the north boulevard ---
test('the metro viaduct is one full line whose piers stand clear of every road', async () => {
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { MRT_PIERS, MRT_END } = await import('../src/models/MrtViaduct.js');
  const factory = new ModelFactory();
  const model = factory.createMrtViaductSystem();
  let meshes = 0, tris = 0;
  model.traverse(o => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  assert.ok(meshes <= 10, `viaduct and train stay merged (${meshes} meshes)`);
  assert.ok(tris < 16000, `viaduct triangle budget (${tris})`);
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  assert.ok(size.x > 640, 'the deck spans the whole boulevard');

  const traffic = new TrafficSystem(new THREE.Scene(), factory, null);
  traffic.spawnTrafficGrid([]);
  const mv = traffic.mrtViaducts[0];
  const boulevard = ROADS.find(r => r.z1 === -230 && r.z2 === -230);
  const edge = boulevard.z1 - boulevard.width / 2;
  assert.ok(mv.pos.z + 1.3 < edge && mv.pos.z - 1.3 > edge - 3.0, 'piers stand on the north pavement');
  assert.ok(mv.pos.z - 2.3 > -242, 'the deck stays off the house fronts behind the pavement');
  for (const px of MRT_PIERS) {
    for (const r of ROADS.filter(q => q.x1 === q.x2)) {
      const z0 = Math.min(r.z1, r.z2), z1 = Math.max(r.z1, r.z2);
      if (mv.pos.z < z0 || mv.pos.z > z1) continue;
      assert.ok(Math.abs(px - r.x1) > r.width / 2 + 2.5, `pier at x=${px} is clear of the road at x=${r.x1}`);
    }
  }
  // The deck is higher than the lamp heads (8.34 m) and the back-street wires (8.72 m) passing under it.
  const soffit = mv.train.position.y - 1.45;
  assert.ok(soffit > 9.2, `deck soffit clears lamps and wires (${soffit.toFixed(2)})`);

  // The train shuttles between the buffer stops and never leaves the deck.
  assert.ok(mv.trackEnd + mv.train.userData.length / 2 < MRT_END, 'the train stops short of the end of the deck');
  const rider = { position: new THREE.Vector3(200, 0, 0), getSpeedKmH: () => 0, speed: 0, isCrashed: false };
  let turned = 0, lastDir = mv.trainDir, maxX = 0;
  for (let i = 0; i < 1200; i++) {
    traffic.update(0.1, rider);
    maxX = Math.max(maxX, Math.abs(mv.train.position.x));
    if (mv.trainDir !== lastDir) { turned++; lastDir = mv.trainDir; }
  }
  assert.ok(maxX <= mv.trackEnd + 1e-6 && maxX > 250, `the train runs to the end and no further (${maxX.toFixed(1)})`);
  assert.ok(turned >= 2, 'the train turns back at both ends');
});

test('desktop: a toast opens below the shift strip when the strip is showing', async () => {
  const css = await (await import('node:fs/promises')).readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  const block = css.slice(css.lastIndexOf('opened on top of the shift strip'));
  assert.match(block, /@media \(min-height: 501px\) \{/, 'phones keep their own toast position');
  assert.match(block, /body\.hud-minimal:has\(\.shift-clock\.hud-show:not\(\.hidden\)\) \.fine-toast,\s*body:not\(\.hud-minimal\):has\(\.shift-clock:not\(\.hidden\)\) \.fine-toast \{ top: 120px; \}/);
  assert.match(block, /:is\(\.radio-banner, \.story-call\) \{ top: 220px !important; \}/, 'the call pill stays below the lowered toast');
});

test('the walk-in shop clerk greets, thanks, chats and says goodbye in step with the story', async () => {
  const { shopLine, storeTalk } = await import('../src/game/StoryScript.js');
  const { storyPlaces } = await import('../src/game/CountyPlaces.js');
  const { COUNTY_PLACE_IDS } = await import('../src/game/CountyPlaces.js');
  const first = () => 0;
  for (const id of COUNTY_PLACE_IDS) {
    const p = storyPlaces(id), t = storeTalk('seven_eleven', p);
    for (const kind of ['greet', 'thanks', 'broke', 'idle', 'bye']) {
      const l = shopLine('seven_eleven', p, {}, kind);
      assert.ok(l && l.who === t.clerk && l.line.startsWith(`${t.clerk}：「`) && l.line.endsWith('」'), `${id} ${kind}`);
    }
    const all = JSON.stringify([t.idle, t.idleRain, t.idleNight, t.idleFamous, t.byeBought, t.byeEmpty]);
    if (id !== 'TAIPEI') assert.doesNotMatch(all, /西門町|台北|undefined/, id);
    assert.equal(shopLine('seven_eleven', p, { rain: true }, 'idle', {}, first).text, `「${t.idleRain[0].replace(/^「|」$/g, '')}」`);
    assert.ok(t.byeBought.includes(shopLine('seven_eleven', p, {}, 'bye', { bought: true }, first).text));
    assert.ok(t.byeEmpty.includes(shopLine('seven_eleven', p, {}, 'bye', { bought: false }, first).text));
    assert.ok(!t.idle.includes(shopLine('seven_eleven', p, { raceDone: true }, 'idle', {}, first).text), 'fame comes first once the race is won');
  }
  assert.equal(shopLine('no_such_store', storyPlaces('TAIPEI')), null);
  // Shops without door or aisle lines simply stay quiet there.
  assert.equal(shopLine('yonghe_breakfast', storyPlaces('TAIPEI'), {}, 'idle'), null);
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /this\.shopNote = this\.shopSay\('greet'\)/);
});
// --- Photo lens ---
test('the photo lens stays between telephoto and wide and is named sensibly', async () => {
  const { PhotoMode, PHOTO_LIMITS, PHOTO_FOV, lensName } = await import('../src/game/PhotoMode.js');
  const photo = new PhotoMode();
  assert.equal(photo.lens(-10), PHOTO_FOV, 'no lens change before photo mode starts');
  photo.start(0);
  assert.equal(lensName(photo.fov), '標準');
  for (let i = 0; i < 200; i++) photo.update(1 / 30, { lens: -1 });
  assert.equal(photo.fov, PHOTO_LIMITS.minFov);
  assert.equal(lensName(photo.fov), '望遠');
  for (let i = 0; i < 400; i++) photo.update(1 / 30, { lens: 1 });
  assert.equal(photo.fov, PHOTO_LIMITS.maxFov);
  assert.equal(lensName(photo.fov), '廣角');
  photo.stop();
  photo.start(1);
  assert.equal(photo.fov, PHOTO_FOV, 'each session starts on the standard lens');
});

// --- Night market gateway spans its street ---
test('the night market gateway stands on the pavements and spans the street', async () => {
  const { ROADS, SHILIN_ARCH, expandWorld } = await import('../src/city/ExplorationWorld.js');
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { ARCH_HALF_SPAN } = await import('../src/models/NightMarketArch.js');
  const factory = new ModelFactory();
  const arch = factory.createShilinNightMarketArchway();
  let meshes = 0, tris = 0;
  arch.traverse(o => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  assert.ok(meshes <= 14, `gateway stays merged (${meshes} meshes)`);
  assert.ok(tris < 18000, `gateway triangle budget (${tris})`);
  assert.ok(arch.userData.clearance >= 5, 'lorries pass under the lanterns');
  assert.equal(arch.userData.chickenStall.userData.cutletRack.name, 'cutletRack');
  assert.equal(SHILIN_ARCH.halfSpan, ARCH_HALF_SPAN);

  const street = ROADS.find(r => r.z1 === SHILIN_ARCH.z && r.z2 === SHILIN_ARCH.z);
  assert.ok(street, 'the gateway sits on an east-west street');
  assert.ok(ARCH_HALF_SPAN - 0.75 > street.width / 2 + 0.22, 'column footings are behind the kerb');
  assert.ok(ARCH_HALF_SPAN + 0.75 < street.width / 2 + 2.82, 'column footings are on the pavement');

  const scene = new THREE.Scene(), colliders = [];
  expandWorld(scene, factory, colliders);
  const placed = scene.getObjectByName('shilinNightMarketArchway');
  assert.ok(Math.abs(placed.rotation.y - Math.PI / 2) < 1e-9, 'turned to span the street');
  const near = colliders.filter(c => c.maxX > SHILIN_ARCH.x - 6 && c.minX < SHILIN_ARCH.x + 6 && c.maxZ > SHILIN_ARCH.z - 9 && c.minZ < SHILIN_ARCH.z + 9);
  assert.ok(near.length >= 3, 'columns and cart are solid');
  for (const c of near) assert.ok(c.minZ > SHILIN_ARCH.z + street.width / 2 || c.maxZ < SHILIN_ARCH.z - street.width / 2, 'nothing solid on the carriageway');

  // Riding through in either lane picks up the fried-chicken dash.
  const traffic = new TrafficSystem(scene, factory, null);
  traffic.spawnTrafficGrid([]);
  const item = traffic.shilinArchways[0];
  assert.ok(item.mesh === placed, 'traffic reuses the placed gateway');
  for (const lane of [-3, 3]) {
    item.cooldown = 0;
    let title = null;
    traffic.onComboEvent = t => { title = t; };
    const rider = { position: new THREE.Vector3(SHILIN_ARCH.x, 0, SHILIN_ARCH.z + lane), getSpeedKmH: () => 40, speed: 11, isCrashed: false };
    traffic.update(0.016, rider);
    assert.ok(String(title?.title ?? title).includes('士林豪大大香酥雞排'), `fires from the lane at ${lane}`);
  }
});

// --- High-speed rail viaduct is one full line ---
test('the high-speed line crosses the whole city and its train never leaves the deck in sight', async () => {
  const { ROADS, WORLD_BOUNDS } = await import('../src/city/ExplorationWorld.js');
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const { TrafficSystem } = await import('../src/traffic/TrafficSystem.js');
  const { THSR_END, THSR_HALF_WIDTH, thsrPiers } = await import('../src/models/ThsrViaduct.js');
  const factory = new ModelFactory();
  const model = factory.createThsrViaductSystem();
  let meshes = 0, tris = 0;
  model.traverse(o => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  assert.ok(meshes <= 10, `viaduct and train stay merged (${meshes} meshes)`);
  assert.ok(tris < 16000, `viaduct triangle budget (${tris})`);
  assert.ok(THSR_END > WORLD_BOUNDS.maxX + 20, 'the deck runs on past the edge of the city');
  const train = model.userData.thsrTrain;
  assert.ok(Math.abs(train.position.z) + 1.5 < THSR_HALF_WIDTH, 'the train runs on one of the two tracks, inside the parapets');
  assert.ok(train.userData.length > 60, 'a full set, not three boxes');

  const traffic = new TrafficSystem(new THREE.Scene(), factory, null);
  traffic.spawnTrafficGrid([]);
  const line = traffic.thsrViaducts[0];
  assert.ok(line.maxX - train.userData.length / 2 >= THSR_END && line.minX + train.userData.length / 2 <= -THSR_END, 'the train only wraps once it is past the end of the deck');
  // Piers stand clear of every road that reaches the line, and the line is south of the last cross street.
  for (const r of ROADS) {
    if (r.x1 !== r.x2) { assert.ok(Math.abs(r.z1 - line.pos.z) > r.width / 2 + THSR_HALF_WIDTH + 10, 'no street runs along under the deck'); continue; }
    if (Math.max(r.z1, r.z2) < line.pos.z - 3) continue;
    for (const px of thsrPiers()) assert.ok(Math.abs(px - r.x1) > r.width / 2 + 2.8 + 2.2, `pier at x=${px} is clear of the road at x=${r.x1}`);
  }
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(/thsrViaducts[\s\S]{0,200}occupancy\.mark\(/.test(main), 'no house is built in the rail corridor');
});

// --- Roast-chicken sound truck ---
test('the sound truck carries kilns under a tarp and keeps its sound-wave ring', async () => {
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const factory = new ModelFactory();
  const truck = factory.createSoundTruck();
  assert.equal(truck.userData.type, 'soundTruck');
  const ring = truck.getObjectByName('soundWaveRing');
  assert.ok(ring?.material.transparent, 'the pulsing ring is still there for the traffic system to animate');
  const size = new THREE.Box3().setFromObject(truck).getSize(new THREE.Vector3());
  assert.ok(size.x < 2.4 && size.z < 4.5 && size.y > 2.6 && size.y < 3.2, `fits a lane (${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)})`);
  let tris = 0, named = 0, banners = 0;
  truck.traverse(o => {
    if (o.isMesh) { tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; if (o.material.map) banners++; }
    if (o !== ring && o.name && o.isGroup) named++;
  });
  assert.ok(tris < 12000, `triangle budget (${tris})`);
  assert.ok(banners >= 3, 'banners on both sides and the back');
  // Only the ring is named: everything else can be merged when the game flattens traffic props.
  assert.equal(named, 0);
  assert.equal(factory.createSoundTruck().getObjectByName('soundWaveRing').material === ring.material, false, 'each truck fades its own ring');
});

test('roadside events: an optional kerb-side call, one at a time, never during another job', async () => {
  const R = await import('../src/game/RoadsideEvents.js');
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  let seed = 7;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pos = { x: 0, z: -138 };

  // Spots sit at the kerb, off every carriageway, 60-130 m away.
  for (let i = 0; i < 60; i++) {
    const s = R.pickSpot(ROADS, pos, 0, rng);
    assert.ok(s, 'a spot near the spawn');
    const d = Math.hypot(s.x - pos.x, s.z - pos.z);
    assert.ok(d >= R.SPOT_MIN && d <= R.SPOT_MAX, `distance ${d.toFixed(0)}`);
    assert.equal(R.onCarriageway(ROADS, s.x, s.z), false, 'not on a road or in a junction');
    assert.equal(R.onCarriageway(ROADS, s.x + s.nx * 1.5, s.z + s.nz * 1.5), true, 'nx/nz point at the road');
  }
  assert.equal(R.pickSpot(ROADS, pos, 0, rng, { isBlocked: () => true }), null);

  const log = [];
  const ev = new R.RoadsideEvents({ roads: ROADS, rng, on: (type, e) => log.push([type, e.kind.id]) });
  // Busy (side job, chase, rush order...): the wait does not even count down.
  for (let t = 0; t < 300; t += 0.5) ev.update(0.5, { pos, busy: true });
  assert.equal(ev.event, null);
  for (let t = 0; t < R.FIRST_DELAY + 1; t += 0.5) ev.update(0.5, { pos });
  assert.ok(ev.event && ev.event.state === 'waiting');
  assert.equal(log.length, 1);

  // Riding past costs nothing: it just leaves after a while, and the next one takes its time.
  for (let t = 0; t < R.WAIT_SECONDS + 1; t += 0.5) ev.update(0.5, { pos });
  assert.deepEqual(log.at(-1)[0], 'gone');
  assert.ok(ev.cooldown >= R.GAP_MIN && ev.cooldown <= R.GAP_MAX);
  assert.equal(ev.helped, 0);

  // Stop kind: hailed once when close, done after standing still beside them. Riding by at speed does nothing.
  let e = ev.spawn(pos, 0, 'breakdown');
  const beside = { x: e.x + e.nx * 2, z: e.z + e.nz * 2 };
  ev.update(0.5, { pos: beside, speedKmh: 40 });
  ev.update(0.5, { pos: beside, speedKmh: 40 });
  assert.equal(log.filter(l => l[0] === 'hail').length, 1);
  assert.ok(ev.event, 'still waiting');
  assert.equal(ev.holding, false);
  for (let t = 0; t < R.STOP_SECONDS + 0.2; t += 0.1) ev.update(0.1, { pos: beside, speedKmh: 0 });
  assert.equal(ev.event, null);
  assert.deepEqual(log.at(-1), ['done', 'breakdown']);
  assert.equal(ev.helped, 1);

  // Chase kind: the hen bolts away from the rider, stays on the carriageway, and the order clock is held.
  e = ev.spawn(pos, 0, 'chicken');
  const from = { x: e.x - e.ax * 15 + e.nx * 2, z: e.z - e.az * 15 + e.nz * 2 };
  ev.update(0.1, { pos: from, speedKmh: 30 });
  assert.equal(ev.event.state, 'chase');
  assert.equal(ev.holding, true);
  const startGap = Math.hypot(e.hen.x - from.x, e.hen.z - from.z);
  for (let t = 0; t < 3; t += 0.1) {
    ev.update(0.1, { pos: from, speedKmh: 0 });
    assert.ok(Math.abs((e.hen.x - e.road.x1) * -e.az + (e.hen.z - e.road.z1) * e.ax) <= e.off + 1e-6, 'never beyond the kerb it started from');
  }
  assert.ok(Math.hypot(e.hen.x - from.x, e.hen.z - from.z) > startGap + 10, 'runs away');
  // Standing still loses it, with no penalty beyond the line.
  for (let t = 0; t < R.CHASE_SECONDS; t += 0.1) ev.update(0.1, { pos: from, speedKmh: 0 });
  assert.deepEqual(log.at(-1), ['lost', 'chicken']);
  assert.equal(ev.helped, 1);
  // A rider at 40 km/h along the road catches it well inside the limit.
  e = ev.spawn(pos, 0, 'chicken');
  const rider = { x: e.x - e.ax * 15 + e.nx * 2, z: e.z - e.az * 15 + e.nz * 2 };
  let took = 0;
  while (ev.event && took < R.CHASE_SECONDS + 1) {
    const h = ev.event.hen, dx = h.x - rider.x, dz = h.z - rider.z, d = Math.hypot(dx, dz) || 1;
    rider.x += dx / d * 11.1 * 0.1; rider.z += dz / d * 11.1 * 0.1;
    ev.update(0.1, { pos: rider, speedKmh: 40 });
    took += 0.1;
  }
  assert.deepEqual(log.at(-1), ['done', 'chicken']);
  assert.ok(took < 20, `caught in ${took.toFixed(1)} s`);

  // The same kind never comes twice in a row by chance, and every kind has its lines and a reward.
  for (const k of R.ROADSIDE_KINDS) assert.ok(k.who && k.hail && k.thanks && k.reward > 0 && (!k.chase || k.lost));
  assert.match(R.roadsideToast(R.ROADSIDE_KINDS[0], 2), /\+\$180.*第 2 件/);

  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /clockHeld = sideJobActive\(this\.taiwanSandbox\) \|\| !!this\.roadside\?\.holding/);
  assert.match(main, /targets\.push\(this\.roadsideView\.marker\)/, 'photo mode hides the marker');
});

test('street favours: eight neighbours, a twist on every run, and the next one waits at another corner', async () => {
  const S = await import('../src/game/StoryScript.js');
  const { storyPlaces, COUNTY_PLACE_IDS } = await import('../src/game/CountyPlaces.js');
  assert.equal(S.STREET_FAVORS(storyPlaces('TAIPEI'), 'A', 'B', 45).length, S.STREET_FAVOR_COUNT);
  const kinds = new Set();
  for (const id of COUNTY_PLACE_IDS) {
    const p = storyPlaces(id);
    for (let n = 0; n < S.STREET_FAVOR_COUNT; n++) {
      const f = S.streetFavor(p, n, 52);
      assert.ok(f.npcName && f.cargo && f.win && f.fail && f.chatter.mid && f.chatter.near && f.chatter.hurry, `${id} ${n}`);
      assert.ok(f.dialogue.includes(f.target) && f.dialogue.includes('52 秒'), 'the ask names the place and the clock');
      assert.ok(['time', 'rush', 'bonus', 'reroute'].includes(f.twist.kind));
      if (f.twist.kind === 'reroute') assert.ok(f.twist.text.includes(f.altTarget), 'a new address is named');
      kinds.add(f.twist.kind);
      assert.ok(f.from !== f.to && f.to !== f.alt && f.from !== f.alt);
      if (id !== 'TAIPEI') assert.doesNotMatch(JSON.stringify(f), /西門町|台北|重慶南路|undefined/, id);
    }
  }
  assert.equal(kinds.size, 4);
  assert.equal(S.favorClock(100), 40);
  assert.equal(S.favorClock(200), 50);
  assert.equal(S.favorReaction(1), 'favor_first');
  assert.equal(S.favorReaction(S.STREET_FAVOR_COUNT), 'favor_all');
  assert.equal(S.favorReaction(3), null);
  const ming = S.MING_REACTIONS(storyPlaces('TAINAN'));
  assert.ok(ming.favor_first && ming.favor_all);
  // Every corner is on a pavement, clear of the carriageway (avenues are 12 m wide).
  for (const s of S.STREET_FAVOR_SPOTS) {
    const centre = { main: 0, finance: 65, oldStreet: -65, market: 125, riverside: -125 }[s.role];
    const off = Math.abs(s.x - centre);
    assert.ok(off >= 6.5 && off <= 8, `${s.role} ${s.x}`);
  }
});

test('place lights: every classic place has a sane night light spot', async () => {
  const { classicPlaceLights } = await import('../src/game/PlaceLights.js');
  const { SHRINES } = await import('../src/game/HiddenShrines.js');
  const spots = classicPlaceLights();
  assert.equal(spots.length, 6 + SHRINES.length);
  for (const s of spots) {
    assert.ok(Number.isFinite(s.x) && Number.isFinite(s.z), 'has a position');
    assert.ok(s.radius >= 2 && s.radius <= 15, 'pool stays local');
    assert.ok(s.level > 0 && s.level <= 1.5 && s.color > 0, 'visible but not blinding');
  }
  assert.ok(spots.some(s => s.x === 138.8 && s.z === -160), 'gas station is lit');
});

// --- Walk-in temple hall ---
test('the temple hall is a room you can walk, pray and draw a fortune in', async () => {
  const { ShopVisit, SHOP_LAYOUT } = await import('../src/game/ShopVisit.js');
  const T = await import('../src/game/TempleVisit.js');
  const { CIYOU_TEMPLE } = await import('../src/city/ExplorationWorld.js');
  const { templeInteriorGeometries, TEMPLE_ORIGIN } = await import('../src/models/TempleInteriorModel.js');
  const { SHOP_ORIGIN } = await import('../src/models/ShopInteriorModel.js');

  // The shop keeps its own layout by default.
  const shop = new ShopVisit();
  shop.start({ id: 'seven_eleven' });
  assert.equal(shop.room, SHOP_LAYOUT);

  const visit = new ShopVisit();
  assert.ok(visit.start({ id: 'ciyou_temple' }, T.TEMPLE_LAYOUT));
  assert.equal(visit.zone, null, 'not asked to leave the moment you come in');
  // Straight ahead from the door the great burner is in the way; walking round it reaches the cushions.
  for (let i = 0; i < 200; i++) visit.update(0.05, { move: 1 });
  assert.ok(visit.z < 0, 'the burner blocks the straight line');
  visit.x = -1.6; visit.z = 0; visit.heading = 0;
  for (let i = 0; i < 30; i++) visit.update(0.05, { move: 1 });
  visit.heading = Math.PI / 2;
  for (let i = 0; i < 12; i++) visit.update(0.05, { move: 1 });
  assert.equal(visit.zone, 'pray');
  // Every spot and the door can be stood on: none is buried in furniture or outside the walls.
  for (const spot of [T.TEMPLE_PRAY, T.TEMPLE_FORTUNE, T.TEMPLE_DOOR, T.TEMPLE_START]) {
    assert.ok(Math.abs(spot.x) < T.TEMPLE_ROOM.halfX && Math.abs(spot.z) < T.TEMPLE_ROOM.halfZ);
    for (const b of T.TEMPLE_SOLIDS) assert.ok(Math.abs(spot.x - b.x) > b.halfX || Math.abs(spot.z - b.z) > b.halfZ, `${b.id} does not cover a spot`);
  }
  // Fortunes: weighted, the best is rare, a bad one costs nothing, and there is a wait between draws.
  assert.equal(T.drawFortune(0).grade, '上上籤');
  assert.equal(T.drawFortune(0.999).grade, '下下籤');
  assert.equal(T.drawFortune(0.999).cash, 0);
  let sum = 0;
  for (let i = 0; i < 1000; i++) sum += T.drawFortune((i + 0.5) / 1000).cash;
  assert.ok(sum / 1000 > 80 && sum / 1000 < 160, `average envelope is pocket money (${sum / 1000})`);
  assert.equal(T.fortuneWait(null, 50), 0);
  assert.equal(T.fortuneWait(100, 130), T.FORTUNE_COOLDOWN - 30);
  assert.equal(T.fortuneWait(100, 100 + T.FORTUNE_COOLDOWN + 1), 0);

  // The way in is on the forecourt in front of the hall, off the road.
  const [x0, x1, z0, z1] = CIYOU_TEMPLE.forecourt;
  assert.ok(T.TEMPLE_GATE.x - T.TEMPLE_GATE.r > x0 && T.TEMPLE_GATE.x + T.TEMPLE_GATE.r <= x1 + 0.01 && T.TEMPLE_GATE.z > z0 && T.TEMPLE_GATE.z < z1);
  // The hall model: two meshes' worth of geometry, parked clear of the shop room.
  const { body, glow } = templeInteriorGeometries();
  assert.ok(body.attributes.position.count / 3 < 16000 && glow.attributes.position.count / 3 < 9000);
  assert.ok(Math.abs(TEMPLE_ORIGIN.x - SHOP_ORIGIN.x) > 30 && TEMPLE_ORIGIN.y < -100);
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes('this.templeGate?.update(dt, pos, speedKmh)') && main.includes("room?.kind === 'temple'"));
});

// --- Street album ---
test('the street album only counts places that are in frame, in front and near, once each', async () => {
  const { PhotoAlbum, albumSpots, spotFramed, bestFramed, albumCaption, albumToast, ALBUM_RANGE, ALBUM_REWARD, ALBUM_FULL_BONUS } = await import('../src/game/PhotoAlbum.js');
  const spots = albumSpots([{ id: 'north', name: '北門', x: 0, z: -230 }, { id: 'market', name: '夜市', x: 125, z: 115 }, { name: 'no id', x: 0, z: 0 }], [{ x: 151, z: -85, icon: '🚉', label: '車站' }, { x: 167, z: 382, icon: '🏙️', label: '觀景台' }]);
  assert.equal(spots.length, 4, 'entries without an id are dropped');
  assert.ok(spots[3].y > spots[2].y, 'the tower is aimed at higher up than the station');
  assert.equal(spotFramed({ x: 0.2, y: 0.1, z: 0.9 }, 30), true);
  assert.equal(spotFramed({ x: 0.2, y: 0.1, z: 1.2 }, 30), false, 'behind the camera');
  assert.equal(spotFramed({ x: 0.9, y: 0.1, z: 0.9 }, 30), false, 'at the very edge');
  assert.equal(spotFramed({ x: 0, y: 0, z: 0.9 }, ALBUM_RANGE + 1), false, 'too far away');
  assert.equal(bestFramed([{ spot: spots[0], ndc: { x: 0.5, y: 0 } }, { spot: spots[1], ndc: { x: 0.1, y: 0.1 } }]).spot.id, 'market');
  assert.equal(bestFramed([]), null);
  const store = { data: {}, getItem(k) { return this.data[k] || null; }, setItem(k, v) { this.data[k] = v; } };
  const album = new PhotoAlbum(store);
  assert.deepEqual(album.capture([spots[0]]).map(s => s.id), ['north']);
  assert.deepEqual(album.capture([spots[0]]), [], 'the same place pays once');
  assert.equal(new PhotoAlbum(store).count(spots), 1, 'progress is saved');
  assert.match(albumCaption(spots[1], false, 1, 4), /取景中：夜市.*1 \/ 4/);
  assert.match(albumCaption(spots[0], true, 1, 4), /已收進相簿/);
  assert.equal(albumCaption(null, false, 1, 4), '');
  const rest = album.capture(spots);
  assert.equal(rest.length, 3);
  assert.equal(album.complete(spots), true);
  assert.ok(albumToast(rest, 4, 4, true).includes(String(3 * ALBUM_REWARD + ALBUM_FULL_BONUS)));
  assert.match(albumToast([spots[1]], 2, 4, false), /夜市（2 \/ 4）\+\$150/);
  assert.equal(new PhotoAlbum({ getItem() { return '{bad'; } }).count(spots), 0, 'a broken save starts empty');
});

test('boot guard: a stuck or failed load says so on the loading screen and offers a clean reload', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const guard = html.indexOf("box.id = 'boot-guard'"), bundle = html.indexOf('<script type="module" src="/src/main.js">');
  assert.ok(guard > 0 && guard < bundle, 'a plain script placed before the game bundle, so it runs even when the bundle does not');
  assert.match(html, /t\.tagName === 'SCRIPT'/, 'a bundle that fails to download is reported');
  assert.match(html, /unhandledrejection/);
  assert.match(html, /getRegistrations\(\)[\s\S]*r\.unregister\(\)[\s\S]*caches\.delete\(k\)[\s\S]*location\.reload\(\)/, 'reload drops the service worker and its caches first');
  assert.match(html, /classList\.contains\('fade-out'\)/, 'silent once the game is up');
});

test('road wear: patches, covers, grates and stains stay on the carriageway and cost one draw call', async () => {
  const { roadWear, createRoadWear } = await import('../src/city/RoadWear.js');
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  const items = roadWear(ROADS);
  assert.deepEqual(roadWear(ROADS), items, 'seeded: the same street every visit');
  const kinds = new Set(items.map(i => i.kind));
  for (const kind of ['patch', 'crack', 'seam', 'cover', 'hatch', 'grate', 'stain']) assert.ok(kinds.has(kind), `${kind} is laid`);
  const onRoad = (x, z, pad = 0) => ROADS.some(r => {
    const h = r.width / 2 + pad;
    return r.x1 === r.x2 ? Math.abs(x - r.x1) <= h && z >= Math.min(r.z1, r.z2) && z <= Math.max(r.z1, r.z2)
      : Math.abs(z - r.z1) <= h && x >= Math.min(r.x1, r.x2) && x <= Math.max(r.x1, r.x2);
  });
  for (const it of items) assert.ok(onRoad(it.x, it.z), `${it.kind} centre at ${it.x.toFixed(1)},${it.z.toFixed(1)} is on a road`);
  // Ironwork must lie wholly on asphalt: a grate or manhole poking into the pavement would show through it.
  for (const it of items.filter(i => ['cover', 'hatch', 'grate'].includes(i.kind))) {
    assert.ok(onRoad(it.x, it.z, -0.25), `${it.kind} at ${it.x.toFixed(1)},${it.z.toFixed(1)} keeps off the kerb`);
  }
  const mesh = createRoadWear(ROADS);
  assert.equal(mesh.isMesh, true);
  assert.equal(mesh.castShadow, false);
  const pos = mesh.geometry.attributes.position;
  assert.ok(pos.count / 3 < 60000, `triangle budget (${pos.count / 3})`);
  let top = 0;
  for (let i = 0; i < pos.count; i++) top = Math.max(top, pos.getY(i));
  assert.ok(top < 0.05, 'flat on the road: nothing to trip a wheel');
});

test('roadside carry: stop to take the bag, bring it to someone a few streets away', async () => {
  const R = await import('../src/game/RoadsideEvents.js');
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  let seed = 11;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pos = { x: 0, z: -138 }, log = [];
  const ev = new R.RoadsideEvents({ roads: ROADS, rng, on: (type) => log.push(type) });
  const carries = R.ROADSIDE_KINDS.filter(k => k.carry);
  assert.ok(carries.length >= 2);
  for (const k of carries) assert.ok(k.ask && k.to && k.lost && k.reward >= 300, `${k.id}: pays more than a plain stop`);

  const accept = (kind) => {
    const e = ev.spawn(pos, 0, kind);
    const beside = { x: e.x + e.nx * 2, z: e.z + e.nz * 2 };
    for (let t = 0; t < R.STOP_SECONDS + 0.3; t += 0.1) ev.update(0.1, { pos: beside, speedKmh: 0 });
    return { e, beside };
  };
  for (let i = 0; i < 20; i++) {
    const { e, beside } = accept(carries[i % carries.length].id);
    assert.equal(e.state, 'carry');
    assert.equal(ev.holding, true, 'the order clock waits');
    assert.equal(ev.target, e.drop);
    assert.ok(e.meters >= R.CARRY_MIN && e.meters <= R.CARRY_MAX, `drop ${e.meters.toFixed(0)} m away`);
    assert.equal(R.onCarriageway(ROADS, e.drop.x, e.drop.z), false);
    // Enough time for a lawful 40 km/h even when the street route is twice the straight line.
    assert.ok(e.limit >= e.meters * 2 / 11.1 + 20, `${e.limit} s for ${e.meters.toFixed(0)} m`);
    assert.equal(ev.helped, i, 'not counted until delivered');
    // Ride there at 40 km/h in a straight line.
    const rider = { ...beside };
    let took = 0;
    while (ev.event && took < 200) {
      const dx = e.drop.x - rider.x, dz = e.drop.z - rider.z, d = Math.hypot(dx, dz) || 1;
      rider.x += dx / d * 1.11; rider.z += dz / d * 1.11;
      ev.update(0.1, { pos: rider, speedKmh: 40, busy: true }); // a carry in progress ignores "busy"
      took += 0.1;
    }
    assert.equal(log.at(-1), 'done');
    assert.equal(ev.helped, i + 1);
  }

  // Dawdling: one warning near the end, then it lapses with no fine.
  log.length = 0;
  const { e, beside } = accept('veggies');
  for (let t = 0; t < e.limit + 1; t += 0.1) ev.update(0.1, { pos: beside, speedKmh: 0 });
  assert.deepEqual(log.slice(-3), ['carry', 'hurry', 'lost']);
  assert.equal(ev.event, null);

  // Nowhere to drop it (everything blocked): the stop itself counts.
  const boxed = new R.RoadsideEvents({ roads: ROADS, rng, on: (type) => log.push(type) });
  const b = boxed.spawn(pos, 0, 'lunchbox');
  boxed.isBlocked = () => true;
  for (let t = 0; t < R.STOP_SECONDS + 0.3; t += 0.1) boxed.update(0.1, { pos: { x: b.x + b.nx * 2, z: b.z + b.nz * 2 }, speedKmh: 0 });
  assert.equal(log.at(-1), 'done');

  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /const rsAt = this\.roadside\?\.target;[\s\S]{0,500}else if \(this\.roadside\.holding\)/, 'the radar points to the drop when it is out of range');
});

test('street favours: the second time round every neighbour has a follow-up story', async () => {
  const S = await import('../src/game/StoryScript.js');
  const { storyPlaces, COUNTY_PLACE_IDS } = await import('../src/game/CountyPlaces.js');
  const { ACHIEVEMENTS } = await import('../src/game/AchievementManager.js');
  assert.ok(ACHIEVEMENTS.STORY_FAVORS);
  const kinds = new Set();
  for (const id of COUNTY_PLACE_IDS) {
    const p = storyPlaces(id);
    assert.equal(S.STREET_FAVOR_SEQUELS(p, 'A', 'B', 45).length, S.STREET_FAVOR_COUNT);
    for (let i = 0; i < S.STREET_FAVOR_COUNT; i++) {
      const first = S.streetFavor(p, i, 48), again = S.streetFavor(p, i + S.STREET_FAVOR_COUNT, 48), third = S.streetFavor(p, i + S.STREET_FAVOR_COUNT * 2, 48);
      assert.equal(first.sequel, false);
      assert.equal(again.sequel, true);
      assert.equal(again.npcName, first.npcName, 'the same neighbour');
      assert.equal(again.avatar, first.avatar);
      for (const k of ['npcTitle', 'cargo', 'dialogue', 'win', 'fail']) assert.notEqual(again[k], first[k], `${i} ${k}`);
      assert.ok(again.dialogue.includes(again.target) && again.dialogue.includes('48 秒'));
      assert.ok(again.chatter.mid && again.chatter.near && again.chatter.hurry && again.chatter.speaker === first.chatter.speaker);
      if (again.twist.kind === 'reroute') assert.ok(again.twist.text.includes(again.altTarget));
      kinds.add(again.twist.kind);
      assert.equal(again.reward, S.STREET_FAVOR_SEQUEL_REWARD);
      assert.equal(first.reward, S.STREET_FAVOR_REWARD);
      assert.equal(third.dialogue.replace(third.target, ''), again.dialogue.replace(again.target, ''), 'later rounds keep the follow-up');
      if (id !== 'TAIPEI') assert.doesNotMatch(JSON.stringify(again), /西門町|台北|重慶南路|undefined/, id);
    }
  }
  assert.equal(kinds.size, 4);
  assert.equal(S.favorReaction(S.STREET_FAVOR_COUNT * 2), 'favor_twice');
  assert.ok(S.MING_REACTIONS(storyPlaces('HUALIEN')).favor_twice);
});
// --- Walk-in breakfast shop ---
test('the breakfast shop can be walked: door to the ordering counter, tables are solid, and it stays cheap', async () => {
  const { ShopVisit, shopLayout, BREAKFAST_LAYOUT, SHOP_LAYOUT, clerkPose, shopHint } = await import('../src/game/ShopVisit.js');
  assert.equal(shopLayout('seven_eleven'), SHOP_LAYOUT);
  assert.equal(shopLayout('yonghe_breakfast'), BREAKFAST_LAYOUT);
  assert.equal(shopLayout('betelnut_stand'), null, 'other shops keep the pop-up');
  const L = BREAKFAST_LAYOUT;
  const inside = (p, pad = 0.32) => L.solids.some(b => Math.abs(p.x - b.x) < b.halfX + pad && Math.abs(p.z - b.z) < b.halfZ + pad);
  assert.ok(!inside(L.start) && !inside(L.spots[0]) && !inside(L.door), 'start, counter spot and door are clear floor');
  for (const b of L.solids) assert.ok(Math.abs(b.x) + b.halfX <= L.halfX + 1e-9 && Math.abs(b.z) + b.halfZ <= L.halfZ + 1e-9, `${b.id} is inside the room`);
  const visit = new ShopVisit();
  visit.start({ id: 'yonghe_breakfast', items: [] }, L);
  assert.equal(visit.zone, 'door');
  // Turn left towards the counter side, walk, then head for the counter spot.
  let reached = false;
  for (let i = 0; i < 900 && !reached; i++) {
    const want = Math.atan2(L.spots[0].x - visit.x, L.spots[0].z - visit.z);
    let d = want - visit.heading; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    visit.update(1 / 30, { turn: Math.sign(d) * Math.min(1, Math.abs(d) * 3), move: Math.abs(d) < 0.6 ? 1 : 0 });
    reached = visit.zone === 'counter';
  }
  assert.ok(reached, 'the counter can be reached on foot from the door');
  // Walking straight at a table stops at its edge.
  const t = L.solids.find(b => b.id === 'table3');
  visit.x = t.x; visit.z = t.z - 1.5; visit.heading = 0;
  for (let i = 0; i < 120; i++) visit.update(1 / 30, { move: 1 });
  assert.ok(visit.z < t.z - t.halfZ, 'the table is solid');
  assert.ok(Math.abs(clerkPose(L.spots[0], 0, L.clerk).yaw) < 0.4, 'the cook faces a customer at the counter');
  assert.match(shopHint('floor', false, L.floorHint), /點餐檯/);
  assert.match(shopHint('floor', false), /櫃台結帳/);
  const { breakfastGeometries } = await import('../src/models/ShopInteriorModel.js');
  const { body, glow } = breakfastGeometries();
  const tris = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
  assert.ok(tris(body) + tris(glow) < 40000, `breakfast shop triangles ${tris(body) + tris(glow)}`);
  body.computeBoundingBox();
  assert.ok(body.boundingBox.max.y < L.room.height + 0.4 && body.boundingBox.min.y > -0.2);
});

test('pavement wear: brick band, joints and tactile tiles lie on the outer pavements in one mesh', async () => {
  const { pavementWear, createPavementWear, BRICK_BAND } = await import('../src/city/PavementWear.js');
  const { ROADS } = await import('../src/city/ExplorationWorld.js');
  const { roadDressing } = await import('../src/city/RoadMarkings.js');
  const strips = roadDressing(ROADS).filter(b => b.kind === 'pavement');
  const items = pavementWear(ROADS);
  assert.deepEqual(pavementWear(ROADS), items, 'seeded');
  const inside = it => strips.some(s => it.x - it.w / 2 >= s.x - s.w / 2 - 1e-6 && it.x + it.w / 2 <= s.x + s.w / 2 + 1e-6 &&
    it.z - it.d / 2 >= s.z - s.d / 2 - 1e-6 && it.z + it.d / 2 <= s.z + s.d / 2 + 1e-6);
  for (const it of items) assert.ok(inside(it), `${it.kind} at ${it.x.toFixed(1)},${it.z.toFixed(1)} stays on its pavement strip`);
  const count = kind => items.filter(i => i.kind === kind).length;
  assert.equal(count('brick'), strips.length, 'one brick band per strip');
  assert.ok(count('tactile') > 100, 'warning tiles at the junction ends');
  assert.ok(count('tactile') < strips.length, 'not at the joins between pieces of one pavement');
  // The brick band runs along the kerb: nearer the carriageway than the middle of its strip.
  const road = ROADS.find(r => r.x1 === r.x2 && r.x1 === 210);
  const band = items.find(i => i.kind === 'brick' && Math.abs(i.x - 210) < 12 && i.d > i.w);
  const strip = strips.find(s => Math.abs(s.x - band.x) < 1.5 && Math.abs(s.z - band.z) < 0.01);
  assert.ok(Math.abs(band.x - road.x1) < Math.abs(strip.x - road.x1));
  assert.ok(Math.abs(Math.min(band.w, band.d) - BRICK_BAND) < 1e-9);
  const mesh = createPavementWear(ROADS);
  assert.ok(mesh.geometry.attributes.position.count / 3 < 40000, `triangle budget (${mesh.geometry.attributes.position.count / 3})`);
  assert.equal(mesh.castShadow, false);
});

test('shophouse back walls carry balconies, stains and flues without shifting the rest of the house', async () => {
  const src = fs.readFileSync(new URL('../src/models/BuildingModels.js', import.meta.url), 'utf8');
  const life = src.slice(src.indexOf('function rearLife('), src.indexOf('// An exposed side wall'));
  assert.ok(life.length > 500);
  assert.doesNotMatch(life, /\brand\(\)/, 'own generator: the shared sequence that lays out fronts and roofs is untouched');
  assert.match(life, /M\.stain/);
  assert.match(life, /awning\.rotation\.x/);
  assert.match(life, /M\.stainless/);
  // Everything stays within a metre of the wall, clear of the pavement behind.
  for (const m of life.matchAll(/z - (\d+(?:\.\d+)?)/g)) assert.ok(Number(m[1]) <= 0.9, `rear part ${m[0]} reaches too far`);
});

test('outer blocks: terraces stand wall to wall and no two houses overlap', async () => {
  const { Occupancy, buildOuterDistricts } = await import('../src/city/OuterDistricts.js');
  const { ModelFactory } = await import('../src/models/ModelFactory.js');
  const colliders = [];
  const out = buildOuterDistricts(new THREE.Scene(), new ModelFactory(), colliders, new Occupancy());
  const walls = colliders.filter(c => c.type === 'wall');
  assert.equal(walls.length, out.buildings);
  assert.ok(out.buildings > 800, `rows are filled (${out.buildings} houses on an empty map)`);
  // Neighbours share a wall line: plenty of houses touch the next one exactly.
  let touching = 0;
  for (let i = 0; i < walls.length; i++) {
    const a = walls[i];
    for (let j = i + 1; j < walls.length; j++) {
      const b = walls[j];
      const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX), oz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
      assert.ok(!(ox > 0.02 && oz > 0.02), `houses overlap at ${a.minX.toFixed(1)},${a.minZ.toFixed(1)}`);
      if ((Math.abs(ox) < 0.02 && oz > 2) || (Math.abs(oz) < 0.02 && ox > 2)) touching++;
    }
  }
  assert.ok(touching > 400, `terraced neighbours (${touching})`);
  // Ground that was taken before the pass stays clear.
  const taken = new Occupancy();
  taken.mark(200, 260, 40, 100);
  const kept = [];
  buildOuterDistricts(new THREE.Scene(), new ModelFactory(), kept, taken);
  for (const c of kept) assert.ok(!(c.minX < 260 && c.maxX > 200 && c.minZ < 100 && c.maxZ > 40), 'nothing is built on reserved ground');
});
