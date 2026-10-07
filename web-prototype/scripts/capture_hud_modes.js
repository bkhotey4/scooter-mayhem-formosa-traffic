// Captures the riding HUD in full vs minimal mode plus the pause menu, and checks
// the minimal mode hides the button rows. Usage: start the dev server, then
//   node scripts/capture_hud_modes.js [baseUrl]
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
  await page.evaluate(() => {
    localStorage.setItem('smf_tutorial_v1', JSON.stringify(['walk', 'talk', 'board', 'throttle', 'steer', 'brake', 'deliver', 'chain']));
    window.app.tutorial.completed = new Set(JSON.parse(localStorage.getItem('smf_tutorial_v1')));
  });
  await page.click('#btn-goto-page2');
  await wait(400);
  await page.click('#btn-start-game');
  await wait(1200);
  await page.evaluate(() => {
    const sb = window.app.taiwanSandbox;
    sb.prologueStage = 'board_scooter';
    sb.scooterLocked = false;
    sb.mountScooter();
  });
  await page.waitForFunction(() => !document.body.classList.contains('order-popup-open'), { timeout: 15000 });
  await page.keyboard.down('w');
  await wait(2500);
  await page.keyboard.up('w');
  await wait(1200);

  const visible = sel => page.$eval(sel, el => getComputedStyle(el).display !== 'none' && getComputedStyle(el).opacity !== '0');

  await page.evaluate(() => window.app.setHudMode('full'));
  await wait(300);
  await page.screenshot({ path: `${SHOTS}/hud-full.png` });

  await page.evaluate(() => window.app.setHudMode('minimal'));
  await wait(5200); // let location panels fade out
  assert.equal(await visible('.quick-controls'), false, 'button rows hidden in minimal HUD');
  assert.equal(await visible('.keybind-pill'), false, 'key pill hidden in minimal HUD');
  assert.equal(await visible('.timer-card'), true, 'timer stays');
  assert.equal(await visible('.speedo-card'), true, 'speedometer stays');
  await page.screenshot({ path: `${SHOTS}/hud-minimal.png` });

  await page.keyboard.press('Escape');
  await wait(400);
  const labels = await page.$$eval('.pause-quick-btn', bs => bs.filter(b => !b.hidden).map(b => b.textContent));
  assert.ok(labels.some(t => t.includes('車行改裝')) && labels.some(t => t.includes('聲音')), 'pause menu exposes moved controls');
  await page.screenshot({ path: `${SHOTS}/hud-pause-menu.png` });

  console.log('HUD modes OK. Pause quick settings:', labels);
} finally {
  await browser.close();
}
