// 外送班表: shift clock, a failed order continues the shift, end-of-shift report, next shift.
// Usage: start the dev server, then  node scripts/test_shift.js [baseUrl]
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
    localStorage.removeItem('formosa.dailyDone');
    localStorage.setItem('smf_tutorial_v1', JSON.stringify(['walk', 'talk', 'board', 'throttle', 'steer', 'brake', 'deliver', 'chain']));
  });
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.app?.shift && window.app.artDirection, { timeout: 60000 });
  await page.waitForFunction(() => {
    const btn = document.getElementById('btn-quick-start');
    const r = btn?.getBoundingClientRect();
    return r && r.width > 0 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#btn-quick-start');
  }, { timeout: 60000 });
  const daily = await page.$eval('#daily-challenge-line', el => el.textContent);
  assert.match(daily, /今日挑戰/);
  await page.screenshot({ path: `${SHOTS}/shift-00-start-daily.png` });
  await page.click('#btn-quick-start');
  await page.waitForFunction(() => !document.body.classList.contains('order-popup-open'), { timeout: 15000 });
  await wait(1500);

  const clock = await page.$eval('.shift-clock', el => ({ text: el.textContent, hidden: el.classList.contains('hidden') }));
  assert.equal(clock.hidden, false, 'shift clock shows while delivering');
  assert.match(clock.text, /班表 \d:\d\d/);
  await page.screenshot({ path: `${SHOTS}/shift-01-clock.png` });

  // One good order, then one failed order that should NOT end the shift.
  await page.evaluate(() => window.app.gameMode.completeOrder());
  await wait(400);
  await page.click('#btn-next-order');
  await wait(600);
  await page.evaluate(() => window.app.gameMode.gameOver('測試：珍奶全灑光了！'));
  await wait(400);
  const retryText = await page.$eval('#btn-retry', el => el.textContent);
  assert.match(retryText, /接下一單/, 'failed order offers to continue the shift');
  await page.click('#btn-retry');
  await wait(600);
  let st = await page.evaluate(() => ({ state: window.app.gameMode.state, active: window.app.shift.active, stats: window.app.shift.stats }));
  assert.equal(st.state, 'DELIVERING');
  assert.equal(st.active, true);
  assert.equal(st.stats.orders, 1);
  assert.equal(st.stats.fails, 1);

  // Fast-forward to the end of the shift.
  await page.evaluate(() => { window.app.shift.remaining = 0.5; });
  await page.waitForFunction(() => !document.getElementById('shift-modal').classList.contains('hidden'), { timeout: 15000 });
  const report = await page.evaluate(() => ({
    rank: document.getElementById('shift-rank').textContent,
    orders: document.getElementById('shift-orders').textContent,
    fails: document.getElementById('shift-fails').textContent,
    state: window.app.gameMode.state
  }));
  assert.equal(report.state, 'SHIFT_END');
  assert.equal(report.orders, '1');
  assert.equal(report.fails, '1');
  await page.screenshot({ path: `${SHOTS}/shift-02-report.png` });

  await page.click('#btn-shift-again');
  await wait(800);
  st = await page.evaluate(() => ({ state: window.app.gameMode.state, active: window.app.shift.active, orders: window.app.shift.stats.orders }));
  assert.equal(st.state, 'DELIVERING');
  assert.equal(st.active, true);
  assert.equal(st.orders, 0, 'new shift starts fresh');
  console.log('Shift OK:', report, daily);
} finally {
  await browser.close();
}
