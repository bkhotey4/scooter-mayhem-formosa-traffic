// Plays the prologue with real keyboard input and asserts the step-by-step
// tutorial advances. Usage: start the dev server, then
//   node scripts/test_tutorial_flow.js [baseUrl]
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.argv[2] || 'http://localhost:3017/';
const SHOTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/playtest_screenshots');
const wait = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--use-gl=angle', '--use-angle=d3d11', '--no-sandbox'],
  defaultViewport: { width: 1440, height: 900 }
});

try {
  const page = await browser.newPage();
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.app?.tutorial && window.app.artDirection, { timeout: 60000 });
  await page.evaluate(() => window.app.tutorial.reset());

  await page.click('#btn-goto-page2');
  await wait(400);
  await page.click('#btn-start-game');
  await wait(1500);

  const state = () => page.evaluate(() => {
    const sb = window.app.taiwanSandbox;
    const tip = document.querySelector('.tut-tip');
    return {
      tip: tip.classList.contains('hidden') ? null : tip.querySelector('.tut-tip-title').textContent,
      subtitle: document.querySelector('.tut-subtitle').classList.contains('hidden') ? null : document.querySelector('.tut-subtitle').innerText,
      stage: sb.prologueActive ? sb.prologueStage : 'completed',
      foot: { x: sb.footPos.x, z: sb.footPos.z },
      missionCardVisible: getComputedStyle(document.querySelector('.mission-card')).display !== 'none',
      questModalOpen: !document.getElementById('quest-dialog-modal').classList.contains('hidden'),
      kmh: window.app.controller.getSpeedKmH()
    };
  });

  let s = await state();
  assert.equal(s.tip, '移動', 'first tip teaches walking');
  assert.equal(s.missionCardVisible, false, 'delivery card is hidden during the prologue');
  await page.screenshot({ path: `${SHOTS}/tutorial-01-walk-tip.png` });

  // Real keyboard walking (regression: on-foot used to ignore keyboard input).
  const start = s.foot;
  await page.keyboard.down('w');
  await wait(4500);
  await page.keyboard.up('w');
  s = await state();
  const walked = Math.hypot(s.foot.x - start.x, s.foot.z - start.z);
  assert.ok(walked > 6, `W walks the player on foot (walked ${walked.toFixed(1)}m)`);
  assert.notEqual(s.tip, '移動', 'walk tip dismisses after walking');

  // Ming's greeting subtitle once within range; then step into his beacon.
  await page.evaluate(() => {
    const sb = window.app.taiwanSandbox;
    const ming = sb.quests.find(q => q.id === 'ming_tea').pos;
    sb.footPos.set(ming.x - 5, 0, ming.z - 2);
  });
  await wait(500);
  s = await state();
  assert.equal(s.tip, '對話', 'talk tip appears near Ming');
  assert.match(s.subtitle || '', /表哥阿明/, 'Ming greets with a subtitle');
  await page.screenshot({ path: `${SHOTS}/tutorial-02-talk-tip.png` });

  await page.evaluate(() => {
    const sb = window.app.taiwanSandbox;
    const ming = sb.quests.find(q => q.id === 'ming_tea').pos;
    sb.footPos.set(ming.x - 1, 0, ming.z);
  });
  await wait(400);
  s = await state();
  assert.equal(s.questModalOpen, true, 'Ming dialogue opens on entering his beacon');
  assert.equal(await page.$eval('#quest-npc-name', el => el.textContent), '表哥阿明');
  await page.click('#btn-accept-quest');
  await wait(500);
  s = await state();
  assert.equal(s.stage, 'board_scooter');
  assert.equal(s.tip, '上車', 'board tip after getting the keys');

  // Other NPC beacons must not hijack the prologue.
  await page.evaluate(() => {
    const sb = window.app.taiwanSandbox;
    const other = sb.quests.find(q => q.id !== 'ming_tea');
    sb.footPos.set(other.pos.x, 0, other.pos.z);
  });
  await wait(400);
  assert.equal((await state()).questModalOpen, false, 'no side quest pops up during the prologue');

  await page.evaluate(() => window.app.taiwanSandbox.mountScooter());
  await wait(600);
  s = await state();
  assert.equal(s.stage, 'completed');
  assert.equal(s.tip, '催油門', 'riding tips start after boarding');
  assert.equal(s.missionCardVisible, true, 'delivery card returns after the prologue');

  await page.keyboard.down('w');
  for (let i = 0; i < 30 && (await state()).kmh <= 25; i++) await wait(200);
  await page.keyboard.up('w');
  await wait(300);
  s = await state();
  assert.notEqual(s.tip, '催油門', 'throttle tip dismisses after reaching speed');
  await page.screenshot({ path: `${SHOTS}/tutorial-03-riding.png` });

  console.log('Tutorial flow OK:', s);
} finally {
  await browser.close();
}
