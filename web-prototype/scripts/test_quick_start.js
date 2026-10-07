// One-click start: first run plays the prologue, later runs start on the scooter.
// Usage: start the dev server, then  node scripts/test_quick_start.js [baseUrl]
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
  const load = async () => {
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.app?.tutorial && window.app.artDirection, { timeout: 60000 });
  };
  const state = () => page.evaluate(() => ({
    prologue: window.app.taiwanSandbox.prologueActive,
    mode: window.app.taiwanSandbox.playerMode,
    earnings: window.app.gameMode.totalEarnings,
    sub: document.getElementById('quick-start-sub').textContent
  }));

  await load();
  await page.evaluate(() => localStorage.removeItem('formosa.prologueDone'));
  await load();
  await page.waitForFunction(() => {
    const btn = document.getElementById('btn-quick-start');
    const r = btn.getBoundingClientRect();
    return r.width > 0 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#btn-quick-start');
  }, { timeout: 60000 });
  await wait(600);
  await page.screenshot({ path: `${SHOTS}/start-quick.png` });
  assert.match((await state()).sub, /第一次玩/);
  await page.click('#btn-quick-start');
  await wait(1200);
  let s = await state();
  assert.equal(s.prologue, true, 'first run starts the on-foot prologue');
  assert.equal(s.mode, 'on_foot');

  // Finish the prologue, then come back: should start straight on the scooter.
  await page.evaluate(() => {
    const sb = window.app.taiwanSandbox;
    sb.startQuest(sb.quests.find(q => q.id === 'ming_tea'));
    sb.mountScooter();
  });
  await load();
  assert.match((await state()).sub, /直接上車/);
  await page.click('#btn-quick-start');
  await wait(1200);
  s = await state();
  assert.equal(s.prologue, false, 'returning players skip the prologue');
  assert.equal(s.mode, 'driving');
  assert.equal(s.earnings, 500, 'returning players still get the $500 starting cash');
  console.log('Quick start OK:', s);
} finally {
  await browser.close();
}
