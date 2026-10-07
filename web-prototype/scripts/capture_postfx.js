// Captures the same street view with post-processing off / medium / high (dusk + midnight)
// and reports frame rate per level. Usage: start the dev server, then
//   node scripts/capture_postfx.js [baseUrl]
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.argv[2] || 'http://localhost:3017/'; // argv[3]: comma-separated modes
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
  await page.waitForFunction(() => window.app?.postFx && window.app.artDirection, { timeout: 60000 });
  await page.waitForFunction(() => {
    const btn = document.getElementById('btn-quick-start');
    const r = btn?.getBoundingClientRect();
    return r && r.width > 0 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#btn-quick-start');
  }, { timeout: 60000 });
  await page.click('#btn-quick-start');
  await page.waitForFunction(() => !document.body.classList.contains('order-popup-open'), { timeout: 15000 });
  await page.keyboard.down('w');
  await wait(1800);
  await page.keyboard.up('w');
  await wait(1500);

  const fps = () => page.evaluate(() => new Promise(res => {
    let n = 0; const t0 = performance.now();
    const tick = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(tick); else res(Math.round(n / ((performance.now() - t0) / 1000))); };
    requestAnimationFrame(tick);
  }));

  for (const mood of (process.argv[3] || 'DUSK,MIDNIGHT,RAIN_NIGHT').split(',')) {
    await page.evaluate(m => window.app.timeWeather.setMode(m), mood);
    for (const level of ['off', 'medium', 'high']) {
      await page.evaluate(l => {
        window.app.postFx.setLevel(l);
        const m = window.app.timeWeather.currentMode;
        window.app.postFx.setMood({ night: !!m.night, storm: !!m.rain });
      }, level);
      await wait(500);
      const rate = await fps();
      await page.screenshot({ path: `${SHOTS}/postfx-${mood.toLowerCase()}-${level}.png` });
      console.log(`${mood} ${level}: ~${rate} fps (headless)`);
    }
  }
} finally {
  await browser.close();
}
