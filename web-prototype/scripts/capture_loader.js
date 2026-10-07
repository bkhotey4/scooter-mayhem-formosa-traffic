// Captures the loading screen (desktop + phone width). Usage: start the dev server, then
//   node scripts/capture_loader.js [baseUrl]
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.argv[2] || 'http://localhost:3017/';
const SHOTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/playtest_screenshots');
const wait = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--use-gl=angle', '--use-angle=d3d11', '--no-sandbox']
});
try {
  for (const [name, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
    const page = await browser.newPage();
    await page.setViewport(viewport);
    // Hold the loader on screen: block its fade-out so the capture sees it mid-load.
    await page.evaluateOnNewDocument(() => {
      const add = DOMTokenList.prototype.add;
      DOMTokenList.prototype.add = function (...names) {
        if (names.includes('fade-out')) return;
        return add.apply(this, names);
      };
    });
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.getElementById('loader-bg-img')?.complete, { timeout: 30000 });
    await wait(1200);
    await page.screenshot({ path: `${SHOTS}/loader-${name}.png` });
    await page.close();
  }
  console.log('Loader captured');
} finally {
  await browser.close();
}
