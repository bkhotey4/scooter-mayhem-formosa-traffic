// Verifies stunt-chain HUD/feedback in the running game. Usage: start the dev server, then
//   node scripts/test_chain_feedback.js [baseUrl]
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
  await page.click('#btn-goto-page2');
  await wait(400);
  await page.click('#btn-start-game');
  await wait(1200);

  // Skip the on-foot prologue straight onto the scooter.
  await page.evaluate(() => {
    const sb = window.app.taiwanSandbox;
    sb.prologueStage = 'board_scooter';
    sb.scooterLocked = false;
    sb.mountScooter();
  });
  await wait(500);

  const hud = () => page.evaluate(() => ({
    meterVisible: !document.getElementById('chain-meter').classList.contains('hidden'),
    mult: document.getElementById('chain-mult').textContent,
    tier: document.getElementById('chain-vignette').dataset.tier,
    broken: document.getElementById('chain-vignette').classList.contains('chain-broken'),
    slowMo: window.app.slowMoTimer > 0,
    results: [...document.querySelectorAll('.chain-result')].map(e => e.textContent)
  }));

  await page.evaluate(() => window.app.traffic.onComboEvent('擦身而過！', 150));
  await wait(150);
  assert.equal((await hud()).meterVisible, false, 'single trick does not show the chain meter');

  let sawSlowMo = false;
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => window.app.traffic.onComboEvent('擦身而過！', 150));
    sawSlowMo ||= (await hud()).slowMo;
    await wait(150);
  }
  let h = await hud();
  assert.equal(h.meterVisible, true);
  assert.equal(h.mult, '×3');
  assert.equal(h.tier, '2', 'red edge glow at ×3');
  assert.ok(sawSlowMo, 'slow-motion beat on reaching ×3');
  await page.screenshot({ path: `${SHOTS}/chain-01-x3.png` });

  await page.evaluate(() => window.app.controller.triggerCrash(10));
  await wait(250);
  h = await hud();
  assert.equal(h.meterVisible, false, 'crash ends the chain');
  assert.equal(h.broken, true, 'red break flash on crash');
  assert.ok(h.results.some(t => t.includes('連段中斷')), 'broken chain message');
  await page.screenshot({ path: `${SHOTS}/chain-02-broken.png` });

  console.log('Chain feedback OK:', h);
} finally {
  await browser.close();
}
