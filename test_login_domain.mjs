import { chromium } from '@playwright/test';

(async () => {
  const browser = await chromium.launch({ 
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();

  // Capture everything
  page.on('console', msg => console.log(`[CONSOLE ${msg.type().toUpperCase()}] ${msg.text()}`));
  page.on('pageerror', err => console.log(`[PAGE ERROR] ${err.message}\n${err.stack || ''}`));
  page.on('requestfailed', req => console.log(`[REQUEST FAILED] ${req.url()} ${req.failure()?.errorText}`));

  page.on('response', async res => {
    if (res.url().includes('/api/v1/auth/')) {
      console.log(`[API ${res.status()}] ${res.url()}`);
      const body = await res.json().catch(() => null);
      if (body) console.log(`  body: ${JSON.stringify(body).slice(0, 200)}`);
    }
  });

  console.log('1. Navigating to https://giapha.go7s.net/login...');
  await page.goto('https://giapha.go7s.net/login', { waitUntil: 'networkidle', timeout: 30000 });
  console.log(`2. URL sau khi load: ${page.url()}`);

  console.log('3. Fill credentials...');
  await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
  await page.fill('input[name="password"]', 'Vkn@181213');

  console.log('4. Click submit...');
  await page.click('button[type="submit"]');

  console.log('5. Wait 8s...');
  await page.waitForTimeout(8000);
  console.log(`6. URL cuối: ${page.url()}`);

  // Check storage
  const ls = await page.evaluate(() => ({
    access: localStorage.getItem('giapha_access_token'),
    refresh: localStorage.getItem('giapha_refresh_token'),
  }));
  console.log(`7. localStorage: access=${ls.access ? 'YES' : 'NO'}, refresh=${ls.refresh ? 'YES' : 'NO'}`);

  const cookies = await context.cookies();
  const c = cookies.find(c => c.name === 'access_token');
  console.log(`8. Cookie access_token: ${c ? `YES (len ${c.value.length}, secure=${c.secure}, samesite=${c.sameSite})` : 'NO'}`);
  
  // Try navigating to /dashboard manually
  console.log('9. Navigate to /dashboard...');
  await page.goto('https://giapha.go7s.net/dashboard', { waitUntil: 'networkidle', timeout: 15000 });
  console.log(`10. URL cuối (sau /dashboard): ${page.url()}`);
  
  // Screenshot for visual
  await page.screenshot({ path: '/tmp/login_test_screenshot.png', fullPage: true });
  console.log('11. Screenshot saved to /tmp/login_test_screenshot.png');

  await browser.close();
  console.log('DONE');
})();
