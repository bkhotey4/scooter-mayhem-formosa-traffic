// Career: fresh save is Lv.1 with gated gear; orders give XP; level-up unlocks;
// wallet + level survive a reload; shift report shows XP. Usage: start the dev server, then
//   node scripts/test_career.js [baseUrl]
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

const ready = page => page.waitForFunction(() => {
  const btn = document.getElementById('btn-quick-start');
  const r = btn?.getBoundingClientRect();
  return window.app?.career && r && r.width > 0 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#btn-quick-start');
}, { timeout: 60000 });

try {
  const page = await browser.newPage();
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('formosa.prologueDone', '1');
    localStorage.setItem('smf_tutorial_v1', JSON.stringify(['walk', 'talk', 'board', 'throttle', 'steer', 'brake', 'deliver', 'chain']));
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await ready(page);

  const strip = () => page.$eval('#career-strip', el => el.innerText.replace(/\s+/g, ' '));
  assert.match(await strip(), /Lv\.1 菜鳥外送猴/);
  const vespaLocked = await page.$eval('.starter-card[data-vehicle="vespa"]', el => el.classList.contains('locked'));
  assert.equal(vespaLocked, true, 'vespa locked on a fresh save');
  await page.click('.starter-card[data-vehicle="vespa"]');
  assert.equal(await page.evaluate(() => window.app.shop.equipped.vehicle), 'cygnus', 'locked card cannot be picked');
  await page.screenshot({ path: `${SHOTS}/career-01-start.png` });

  await page.click('#btn-quick-start');
  await page.waitForFunction(() => !document.body.classList.contains('order-popup-open'), { timeout: 15000 });
  assert.equal(await page.evaluate(() => window.app.gameMode.totalEarnings), 500, 'one-time starter cash');

  await page.evaluate(() => window.app.gameMode.completeOrder());
  await wait(400);
  const xpAfterOrder = await page.evaluate(() => window.app.career.xp);
  assert.ok(xpAfterOrder >= 50, `order gives XP (${xpAfterOrder})`);
  await page.click('#btn-next-order');
  await wait(400);

  // Push over Lv.2: the level-up toast and the haomai unlock.
  await page.evaluate(() => window.app.career.addXp(300));
  await wait(300);
  const toast = await page.$$eval('.combo-badge', els => els.map(e => e.textContent).join(' | '));
  assert.match(toast, /升級 Lv\.2/);
  await page.screenshot({ path: `${SHOTS}/career-02-levelup.png` });
  assert.equal(await page.evaluate(() => window.app.career.isUnlocked('vehicle', 'haomai')), true);

  // Reload: wallet and level persist, starter cash is not paid twice.
  const money = await page.evaluate(() => { window.app.saveCareer(); return window.app.gameMode.totalEarnings; });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await ready(page);
  assert.match(await strip(), /Lv\.2/);
  assert.equal(await page.evaluate(() => window.app.gameMode.totalEarnings), money, 'wallet persisted');
  assert.equal(await page.$eval('.starter-card[data-vehicle="haomai"]', el => el.classList.contains('locked')), false);
  await page.click('#btn-quick-start');
  await page.waitForFunction(() => !document.body.classList.contains('order-popup-open'), { timeout: 15000 });
  assert.equal(await page.evaluate(() => window.app.gameMode.totalEarnings), money, 'no second starter cash');

  // Shift end shows XP gained.
  await page.evaluate(() => window.app.gameMode.completeOrder());
  await wait(300);
  await page.click('#btn-next-order');
  await page.evaluate(() => { window.app.shift.remaining = 0.5; });
  await page.waitForFunction(() => !document.getElementById('shift-modal').classList.contains('hidden'), { timeout: 15000 });
  const xpLine = await page.$eval('#shift-xp', el => el.textContent);
  assert.match(xpLine, /\+\d+ XP · Lv\.\d/);
  await page.screenshot({ path: `${SHOTS}/career-03-report.png` });
  console.log('Career OK:', { xpAfterOrder, money, xpLine });
} finally {
  await browser.close();
}
