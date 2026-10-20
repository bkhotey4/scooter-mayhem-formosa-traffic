import puppeteer from 'puppeteer-core';
import path from 'path';

const ARTIFACT_DIR = 'C:/Users/凱/.gemini/antigravity/brain/4eb164eb-a55c-418c-ae54-c60d3fa2f58a';

async function main() {
  console.log('Launching browser to test character outfit system...');
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();

  // Gear selection is level-gated; play these checks with a max-level career.

  await page.evaluateOnNewDocument(() => localStorage.setItem('formosa.career', JSON.stringify({ xp: 99999 })));

  // These checks click HUD buttons, which the default minimal HUD hides.

  await page.evaluateOnNewDocument(() => localStorage.setItem('formosa.hudMode', 'full'));
  await page.setViewport({ width: 1440, height: 900 });

  console.log('Navigating to http://localhost:3001 ...');
  await page.goto('http://localhost:3001', { waitUntil: 'domcontentloaded' });

  // Wait for loading screen to fade out and start modal to be visible
  await page.waitForFunction(() => {
    const l = document.getElementById('game-loader');
    return !l || window.getComputedStyle(l).display === 'none';
  }, { timeout: 10000 });

  console.log('Loading screen finished! Inspecting start modal outfit selector...');
  await new Promise(r => setTimeout(r, 600));

  // Screenshot 1: Start modal showing the new Character Outfit selector
  const menuShot = path.join(ARTIFACT_DIR, 'outfit_start_menu_selector.png');
  await page.screenshot({ path: menuShot });
  console.log('Saved:', menuShot);

  // Click on "西門町山道猴" outfit card
  await page.evaluate(() => {
    const card = document.querySelector('.outfit-card[data-outfit="hypebeast"]');
    if (card) card.click();
  });
  await new Promise(r => setTimeout(r, 400));

  // Proceed to Step 2 and Start Game
  await page.click('#btn-goto-page2');
  await new Promise(r => setTimeout(r, 400));
  await page.click('#btn-start-game');
  await new Promise(r => setTimeout(r, 1200));

  // Screenshot 2: In-game riding with the custom outfit
  const ridingShot = path.join(ARTIFACT_DIR, 'outfit_ingame_riding.png');
  await page.screenshot({ path: ridingShot });
  console.log('Saved:', ridingShot);

  // Press 'F' to dismount on foot
  await page.keyboard.press('KeyF');
  await new Promise(r => setTimeout(r, 800));

  // Screenshot 3: On-foot pedestrian character with the custom outfit
  const onFootShot = path.join(ARTIFACT_DIR, 'outfit_ingame_onfoot.png');
  await page.screenshot({ path: onFootShot });
  console.log('Saved:', onFootShot);

  // Remount scooter ('F') and open Shop
  await page.keyboard.press('KeyF');
  await new Promise(r => setTimeout(r, 600));
  await page.click('#btn-shop');
  await new Promise(r => setTimeout(r, 600));

  // Scroll down in shop to outfit cards
  await page.evaluate(() => {
    const outfitSec = document.getElementById('cards-outfit');
    if (outfitSec) outfitSec.scrollIntoView({ behavior: 'instant', block: 'center' });
  });
  await new Promise(r => setTimeout(r, 400));

  // Screenshot 4: Upgrade Shop showing the Character Outfits section
  const shopShot = path.join(ARTIFACT_DIR, 'outfit_upgrade_shop.png');
  await page.screenshot({ path: shopShot });
  console.log('Saved:', shopShot);

  await browser.close();
  console.log('All character outfit playtest screenshots captured successfully!');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
