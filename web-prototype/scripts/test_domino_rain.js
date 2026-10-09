// Rides into the curbside scooter row (domino knock-over) on a rainy night.
// Usage: start the dev server, then  node scripts/test_domino_rain.js [baseUrl]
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
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('formosa.prologueDone', '1');
    localStorage.setItem('smf_tutorial_v1', JSON.stringify(['walk', 'talk', 'board', 'throttle', 'steer', 'brake', 'deliver', 'chain']));
  });
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.app?.city?.dressing?.curbMesh && window.app.artDirection, { timeout: 60000 });
  await page.waitForFunction(() => {
    const btn = document.getElementById('btn-quick-start');
    const r = btn?.getBoundingClientRect();
    return r && r.width > 0 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#btn-quick-start');
  }, { timeout: 60000 });
  await page.click('#btn-quick-start');
  await page.waitForFunction(() => !document.body.classList.contains('order-popup-open'), { timeout: 15000 });

  await page.evaluate(() => window.app.timeWeather.setMode('RAIN_NIGHT'));
  const rain = await page.evaluate(() => ({
    streaks: window.app.city.dressing.streaks.visible,
    slick: window.app.controller.isStormWeather,
    name: window.app.timeWeather.currentMode.name
  }));
  assert.equal(rain.streaks, true, 'wet sign reflections on in rain night');
  assert.equal(rain.slick, true, 'rain night roads are slippery');

  // Line up behind a long run of the curb row and ride straight into it.
  const start = await page.evaluate(() => {
    const d = window.app.city.dressing;
    // A fixed, unobstructed stretch (random rows can start behind stalls/hazards and flake).
    const rows = d.curb.filter(s => s.wx > 0 && s.row.indexOf(s) === 0 && s.wz > -90 && s.wz < -20).map(s => s.row);
    const row = rows.sort((a, b) => b.length - a.length)[0];
    const first = row[0];
    const c = window.app.controller;
    const heading = Math.atan2(row.axis.x, row.axis.z);
    c.reset(first.wx - row.axis.x * 4, first.wz - row.axis.z * 4, heading);
    c.position.x = first.wx - row.axis.x * 4;
    return { x: first.wx, z: first.wz, n: row.length };
  });
  await page.screenshot({ path: `${SHOTS}/rain-night-street.png` });
  await page.keyboard.down('w');
  await wait(2500);
  await page.keyboard.up('w');
  await page.waitForFunction(() => !window.app.city.dressing.domino, { timeout: 20000 });
  await wait(300);
  const result = await page.evaluate(() => ({
    down: window.app.city.dressing.curb.filter(s => s.state !== 'stand').length,
    score: window.app.gameMode.score,
    pos: [+window.app.controller.position.x.toFixed(1), +window.app.controller.position.z.toFixed(1)],
    crashed: window.app.controller.isCrashed,
    state: window.app.gameMode.state,
    mode: window.app.taiwanSandbox.playerMode,
    modals: [...document.querySelectorAll('.modal-overlay:not(.hidden)')].map(m => m.id)
  }));
  await page.screenshot({ path: `${SHOTS}/domino-knockover.png` });
  assert.ok(result.down >= 2, `riding into the row knocks scooters over: ${JSON.stringify({ start, result })}`);
  assert.ok(result.score > 0, 'domino chain scores a combo');
  console.log('Domino + rain OK:', rain, start, result);
} finally {
  await browser.close();
}
