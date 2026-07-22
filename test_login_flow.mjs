import { chromium } from '@playwright/test';

(async () => {
  console.log('Launching browser...');
  const browser = await chromium.launch({ 
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();

  // Log all console messages from page
  page.on('console', msg => {
    console.log(`[CONSOLE ${msg.type().toUpperCase()}] ${msg.text()}`);
  });

  page.on('pageerror', err => {
    console.log(`[PAGE ERROR] ${err.message}`);
    console.log(err.stack);
  });

  page.on('response', async res => {
    if (res.url().includes('/api/v1/auth/login')) {
      console.log(`[API RESPONSE] Status: ${res.status()}`);
      const body = await res.json().catch(() => null);
      console.log(`[API RESPONSE BODY] ${JSON.stringify(body)}`);
    }
  });

  console.log('Navigating to http://127.0.0.1:3000/login...');
  await page.goto('http://127.0.0.1:3000/login', { waitUntil: 'networkidle' });
  console.log(`Current URL: ${page.url()}`);

  console.log('Filling credentials...');
  await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
  await page.fill('input[name="password"]', 'Vkn@181213');

  console.log('Clicking login...');
  await page.click('button[type="submit"]');

  console.log('Waiting 5s...');
  await page.waitForTimeout(5000);
  console.log(`URL after submit: ${page.url()}`);

  await browser.close();
})();