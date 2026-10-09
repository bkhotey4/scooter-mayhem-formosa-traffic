// Order variety in the running game: rush tag, multi-drop stop counter, rival race bars.
// Usage: start the dev server, then  node scripts/test_order_types.js [baseUrl]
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
  await page.waitForFunction(() => window.app?.shift && window.app.artDirection, { timeout: 60000 });
  await page.waitForFunction(() => {
    const btn = document.getElementById('btn-quick-start');
    const r = btn?.getBoundingClientRect();
    return r && r.width > 0 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#btn-quick-start');
  }, { timeout: 60000 });
  await page.click('#btn-quick-start');
  await page.waitForFunction(() => !document.body.classList.contains('order-popup-open'), { timeout: 15000 });

  const hud = () => page.evaluate(() => ({
    type: window.app.gameMode.orderType.id,
    line: document.querySelector('.order-type-line').classList.contains('hidden') ? null : document.querySelector('.order-type-line').innerText,
    race: !document.querySelector('.race-bars').classList.contains('hidden'),
    badge: document.querySelector('.order-card-badge').textContent
  }));
  assert.equal((await hud()).type, 'normal', 'first order is plain');

  // Next order: force each type in turn by pinning the roll.
  const nextAs = async roll => {
    await page.evaluate(r => { window.app.gameMode.rng = () => r; window.app.gameMode.completeOrder(); }, roll);
    await wait(300);
    await page.click('#btn-next-order');
    await wait(500);
  };

  await nextAs(0.6);
  let h = await hud();
  assert.equal(h.type, 'rush');
  assert.match(h.badge, /急件/, 'order popup announces the type');
  await page.waitForFunction(() => !document.body.classList.contains('order-popup-open'), { timeout: 15000 });
  h = await hud();
  assert.match(h.line, /急件/);

  await nextAs(0.8);
  await page.waitForFunction(() => !document.body.classList.contains('order-popup-open'), { timeout: 15000 });
  h = await hud();
  assert.equal(h.type, 'multi');
  assert.match(h.line, /第 1 \/ 2 站/);
  await page.screenshot({ path: `${SHOTS}/order-multi.png` });

  await nextAs(0.95);
  await page.waitForFunction(() => !document.body.classList.contains('order-popup-open'), { timeout: 15000 });
  await wait(1500);
  h = await hud();
  assert.equal(h.type, 'rival');
  assert.equal(h.race, true, 'rival race bars visible');
  const rivalWidth = await page.$eval('.race-rival', el => parseFloat(el.style.width));
  assert.ok(rivalWidth > 0, 'rival is moving');
  await page.screenshot({ path: `${SHOTS}/order-rival.png` });
  console.log('Order types OK:', h, rivalWidth);
} finally {
  await browser.close();
}
