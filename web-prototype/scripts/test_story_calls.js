// Main story: after the first delivery Ming phones in and a story objective appears.
// Usage: start the dev server, then  node scripts/test_story_calls.js [baseUrl]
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
  await page.waitForFunction(() => window.app?.story && window.app.artDirection, { timeout: 60000 });
  await page.waitForFunction(() => {
    const btn = document.getElementById('btn-quick-start');
    const r = btn?.getBoundingClientRect();
    return r && r.width > 0 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#btn-quick-start');
  }, { timeout: 60000 });
  await page.click('#btn-quick-start');
  await page.waitForFunction(() => !document.body.classList.contains('order-popup-open'), { timeout: 15000 });

  // Complete the first order, then take the next one.
  await page.evaluate(() => window.app.gameMode.completeOrder());
  await wait(500);
  await page.click('#btn-next-order').catch(() => page.evaluate(() => { document.getElementById('summary-modal')?.classList.add('hidden'); window.app.gameMode.nextOrder(); }));
  await page.waitForFunction(() => !document.body.classList.contains('order-popup-open'), { timeout: 15000 });

  await page.waitForFunction(() => !document.querySelector('.story-call').classList.contains('hidden'), { timeout: 15000 });
  await wait(2000);
  const during = await page.evaluate(() => ({
    sub: document.querySelector('.tut-subtitle').innerText,
    call: document.querySelector('.story-call').innerText
  }));
  assert.match(during.call, /表哥阿明/);
  assert.match(during.sub, /表哥阿明/);
  await page.screenshot({ path: `${SHOTS}/story-01-call.png` });

  await page.waitForFunction(() => !document.querySelector('.story-objective').classList.contains('hidden'), { timeout: 20000 });
  const objective = await page.$eval('.story-objective', el => el.textContent);
  assert.match(objective, /主線：回阿明改裝車行接急件 · \d+m/);
  await page.screenshot({ path: `${SHOTS}/story-02-objective.png` });
  console.log('Story OK:', during, objective);
} finally {
  await browser.close();
}
