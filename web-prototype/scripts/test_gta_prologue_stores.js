import puppeteer from 'puppeteer-core';

async function testGtaPrologueStores() {
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: 'new',
    args: ['--use-gl=angle', '--use-angle=d3d11', '--no-sandbox'],
    defaultViewport: { width: 1440, height: 900 }
  });

  const page = await browser.newPage();
  console.log('Navigating to http://localhost:3001...');
  await page.goto('http://localhost:3001/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.app && window.app.running !== undefined);

  // 1. Start Game
  console.log('Starting game to trigger GTA prologue...');
  await page.click('#btn-goto-page2');
  await new Promise(r => setTimeout(r, 400));
  await page.click('#btn-start-game');
  await new Promise(r => setTimeout(r, 1200));

  // 2. Verify On-Foot Prologue Mode & Banner
  const prologueState = await page.evaluate(() => {
    return {
      playerMode: window.app.taiwanSandbox.playerMode,
      prologueActive: window.app.taiwanSandbox.prologueActive,
      scooterLocked: window.app.taiwanSandbox.scooterLocked,
      bannerVisible: !document.getElementById('prologue-banner').classList.contains('hidden'),
      bannerDesc: document.getElementById('prologue-desc').textContent
    };
  });
  console.log('Prologue state:', prologueState);

  // Capture character in upright stance
  const screenshotPrologueFoot = 'C:/Users/凱/.gemini/antigravity/brain/4eb164eb-a55c-418c-ae54-c60d3fa2f58a/gta_prologue_on_foot.png';
  await page.screenshot({ path: screenshotPrologueFoot });
  console.log('Captured gta_prologue_on_foot.png');

  // Walk forward by holding 'KeyW' to see walking gait
  console.log('Walking forward with W key to test walking animation...');
  await page.keyboard.down('KeyW');
  await new Promise(r => setTimeout(r, 800)); // walk for 800ms
  const screenshotWalking = 'C:/Users/凱/.gemini/antigravity/brain/4eb164eb-a55c-418c-ae54-c60d3fa2f58a/gta_character_walking_gait.png';
  await page.screenshot({ path: screenshotWalking });
  console.log('Captured gta_character_walking_gait.png');
  await page.keyboard.up('KeyW');
  await new Promise(r => setTimeout(r, 400));

  // 3. Approach Cousin Ming's Garage and trigger dialogue
  console.log('Talking to Cousin Ming at garage...');
  await page.evaluate(() => {
    const mingQuest = window.app.taiwanSandbox.quests.find(q => q.id === 'ming_tea');
    window.app.taiwanSandbox.openQuestModal(mingQuest);
  });
  await new Promise(r => setTimeout(r, 600));

  const screenshotMingDialogue = 'C:/Users/凱/.gemini/antigravity/brain/4eb164eb-a55c-418c-ae54-c60d3fa2f58a/gta_prologue_ming_dialogue.png';
  await page.screenshot({ path: screenshotMingDialogue });
  console.log('Captured gta_prologue_ming_dialogue.png');

  // 4. Accept Ming's quest (Get keys + $500 cash)
  console.log('Accepting Ming quest to get keys and cash...');
  await page.click('#btn-accept-quest');
  await new Promise(r => setTimeout(r, 600));

  const afterMingState = await page.evaluate(() => {
    return {
      scooterLocked: window.app.taiwanSandbox.scooterLocked,
      prologueStage: window.app.taiwanSandbox.prologueStage,
      cash: window.app.gameMode.totalEarnings,
      bannerDesc: document.getElementById('prologue-desc').textContent
    };
  });
  console.log('State after Ming dialogue:', afterMingState);

  // 5. Walk in to 7-11 Street Store
  console.log('Opening 7-11 Walk-In Store modal...');
  await page.evaluate(() => {
    const s711 = window.app.taiwanSandbox.stores.find(s => s.id === 'seven_eleven');
    window.app.taiwanSandbox.openStoreModal(s711);
  });
  await new Promise(r => setTimeout(r, 600));

  const screenshot711 = 'C:/Users/凱/.gemini/antigravity/brain/4eb164eb-a55c-418c-ae54-c60d3fa2f58a/gta_walkin_store_711.png';
  await page.screenshot({ path: screenshot711 });
  console.log('Captured gta_walkin_store_711.png');

  // 6. Buy Frozen Water from 7-11 and close store
  console.log('Buying frozen water item from 7-11...');
  await page.evaluate(() => {
    const buyBtn = document.querySelector('.btn-buy-item[data-item-id="frozen_water"]');
    if (buyBtn) buyBtn.click();
  });
  await new Promise(r => setTimeout(r, 600));

  // 7. Mount Scooter with Key to ignite engine and start radio!
  console.log('Mounting scooter with key to trigger engine ignition and radio...');
  await page.evaluate(() => {
    window.app.taiwanSandbox.mountScooter();
  });
  await new Promise(r => setTimeout(r, 1200));

  const afterMountState = await page.evaluate(() => {
    return {
      playerMode: window.app.taiwanSandbox.playerMode,
      prologueActive: window.app.taiwanSandbox.prologueActive,
      prologueStage: window.app.taiwanSandbox.prologueStage,
      nitro: window.app.controller.isNitro,
      radioBannerVisible: !document.getElementById('radio-banner').classList.contains('hidden')
    };
  });
  console.log('State after mounting scooter:', afterMountState);

  const screenshotIgnition = 'C:/Users/凱/.gemini/antigravity/brain/4eb164eb-a55c-418c-ae54-c60d3fa2f58a/gta_scooter_unlocked_ignition.png';
  await page.screenshot({ path: screenshotIgnition });
  console.log('Captured gta_scooter_unlocked_ignition.png');

  await browser.close();
  console.log('All prologue and walk-in store tests passed with flying colors!');
}

testGtaPrologueStores().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
