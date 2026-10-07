import puppeteer from 'puppeteer-core';
import path from 'path';

const ARTIFACT_DIR = 'C:/Users/凱/.gemini/antigravity/brain/4eb164eb-a55c-418c-ae54-c60d3fa2f58a';

async function main() {
  console.log('Launching Chrome via puppeteer-core...');
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  console.log('Navigating to http://localhost:3001 ...');
  // Don't await full load so we capture in-flight loading screen
  page.goto('http://localhost:3001');

  // Wait 750ms to capture mid-loading screen
  await new Promise(r => setTimeout(r, 750));

  const loadingShot = path.join(ARTIFACT_DIR, 'scooter_loading_screen.png');
  await page.screenshot({ path: loadingShot });
  console.log('Captured mid-loading screenshot:', loadingShot);

  // Check loader state in DOM
  const loaderState = await page.evaluate(() => {
    const l = document.getElementById('game-loader');
    const pct = document.getElementById('loader-pct-display');
    const title = document.getElementById('loader-stage-title');
    const en = document.getElementById('loader-stage-en');
    const tip = document.getElementById('loader-tip-text');
    return {
      exists: !!l,
      visible: l ? window.getComputedStyle(l).display !== 'none' : false,
      opacity: l ? window.getComputedStyle(l).opacity : null,
      pct: pct ? pct.innerText : null,
      title: title ? title.innerText : null,
      en: en ? en.innerText : null,
      tip: tip ? tip.innerText : null
    };
  });
  console.log('Loader state at 750ms:', loaderState);

  // Wait until loading finishes (~2.5s total)
  await new Promise(r => setTimeout(r, 2400));

  const finishedShot = path.join(ARTIFACT_DIR, 'scooter_after_loader.png');
  await page.screenshot({ path: finishedShot });
  console.log('Captured post-loading screenshot:', finishedShot);

  const finalLoaderState = await page.evaluate(() => {
    const l = document.getElementById('game-loader');
    return {
      exists: !!l,
      display: l ? l.style.display : null,
      classList: l ? Array.from(l.classList) : []
    };
  });
  console.log('Final loader state:', finalLoaderState);

  await browser.close();
  console.log('Done test_loading_screen successfully!');
}

main().catch(err => {
  console.error('Error in main:', err);
  process.exit(1);
});
