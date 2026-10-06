import puppeteer from 'puppeteer-core';

async function testGtaPhase2() {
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

  // 1. Start Driving (Next to Step 2 -> Start)
  console.log('Starting game...');
  await page.click('#btn-goto-page2');
  await new Promise(r => setTimeout(r, 400));
  await page.click('#btn-start-game');
  await new Promise(r => setTimeout(r, 1200));

  // 2. Test Radio Station Switching with 'R' key
  console.log('Pressing R to cycle Radio Station...');
  await page.keyboard.press('KeyR'); // cycle to FM 94.87 警廣路況台
  await new Promise(r => setTimeout(r, 600));

  const screenshotRadio = 'C:/Users/凱/.gemini/antigravity/brain/4eb164eb-a55c-418c-ae54-c60d3fa2f58a/gta_radio_station_hud.png';
  await page.screenshot({ path: screenshotRadio });
  console.log('Captured gta_radio_station_hud.png');

  // 3. Test Crazy Taxi Mode: Board a Taxi and pick up passenger
  console.log('Simulating Taxi hijack and passenger pickup...');
  await page.evaluate(() => {
    // Switch to Taxi vehicle mode
    window.app.taiwanSandbox.drivenVehicleType = 'taxi';
    window.app.controller.maxSpeed = 25;
    
    // Pick up the first taxi passenger
    const p = window.app.taiwanSandbox.taxiPassengers[0];
    window.app.taiwanSandbox.pickupTaxiPassenger(p);
  });
  await new Promise(r => setTimeout(r, 800));

  const screenshotTaxi = 'C:/Users/凱/.gemini/antigravity/brain/4eb164eb-a55c-418c-ae54-c60d3fa2f58a/gta_crazy_taxi_meter.png';
  await page.screenshot({ path: screenshotTaxi });
  console.log('Captured gta_crazy_taxi_meter.png');

  // 4. Test Radar GPS Route Line & Quest Beacons
  console.log('Testing Radar GPS & Quest Beacons...');
  const screenshotRadar = 'C:/Users/凱/.gemini/antigravity/brain/4eb164eb-a55c-418c-ae54-c60d3fa2f58a/gta_radar_gps_route.png';
  await page.screenshot({ path: screenshotRadar });
  console.log('Captured gta_radar_gps_route.png');

  await browser.close();
  console.log('All tests completed successfully!');
}

testGtaPhase2().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
