import { chromium } from '@playwright/test';

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });
  const ctx = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 900 }
  });
  const page = await ctx.newPage();

  let screenshotCount = 0;
  const snap = async (label) => {
    await page.waitForTimeout(500);
    await page.screenshot({ path: `/tmp/snap_${String(++screenshotCount).padStart(2, '0')}_${label}.png`, fullPage: false });
    console.log(`  [snap ${screenshotCount}] /tmp/snap_${String(screenshotCount).padStart(2, '0')}_${label}.png`);
  };

  // Capture ALL errors with stack traces
  page.on('pageerror', async err => {
    console.log(`\n!!! PAGE ERROR !!!`);
    console.log(`Message: ${err.message}`);
    console.log(`Stack:\n${err.stack?.split('\n').slice(0, 5).join('\n')}`);
    await snap('PAGEERROR');
  });
  page.on('console', msg => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      console.log(`[BROWSER ${msg.type().toUpperCase()}] ${msg.text()}`);
      // Also check for React errors
      const text = msg.text();
      if (text.includes('Error') || text.includes('error') || text.includes('Error:')) {
        snap('CONSOLE_ERROR');
      }
    }
  });

  // Track ALL URL changes with timing
  page.on('framenavigated', async frame => {
    if (frame === page.mainFrame()) {
      console.log(`\n>> NAVIGATED to: ${page.url()}`);
      await snap(page.url().replace(/[^a-z]/g, '_').slice(0, 40));
    }
  });

  // Track 4xx/5xx responses
  page.on('response', async res => {
    if (res.status() >= 400) {
      const body = await res.text().catch(() => '');
      console.log(`\n!!! HTTP ${res.status()} !!!`);
      console.log(`URL: ${res.url()}`);
      console.log(`Body: ${body.slice(0, 300)}`);
      await snap(`HTTP_${res.status()}`);
    }
  });

  try {
    // Clear all storage first
    await ctx.clearCookies();
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });

    console.log('\n=== STEP 1: Go to login page ===');
    await page.goto('https://giapha.go7s.net/login', { waitUntil: 'load', timeout: 20000 });
    await snap('login_page');

    console.log('\n=== STEP 2: Fill form ===');
    await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
    await page.fill('input[name="password"]', 'Vkn@181213');
    await snap('form_filled');

    console.log('\n=== STEP 3: Submit ===');
    await page.click('button[type="submit"]');

    console.log('\n=== STEP 4: Wait for navigation (30s) ===');
    // Wait up to 30s for URL to change from /login
    const start = Date.now();
    try {
      await page.waitForFunction(
        () => !window.location.pathname.includes('/login'),
        { timeout: 30000 }
      );
      const elapsed = Date.now() - start;
      console.log(`Redirected in ${elapsed}ms to: ${page.url()}`);
    } catch {
      console.log(`Still on login page after 30s! URL=${page.url()}`);
      const bodyText = await page.evaluate(() => document.body.innerText.slice(0, 500));
      console.log(`Page content: ${bodyText.replace(/\n/g, ' | ')}`);
    }

    console.log('\n=== STEP 5: Wait more 5s for all data ===');
    await page.waitForTimeout(5000);
    await snap('final_state');

    console.log('\n=== STEP 6: Current state ===');
    console.log(`URL: ${page.url()}`);
    console.log(`Title: ${await page.title()}`);
    const bodyText = await page.evaluate(() => document.body.innerText.slice(0, 600));
    console.log(`Body: ${bodyText.replace(/\n/g, ' | ')}`);

    // Take multiple screenshots over time
    console.log('\n=== STEP 7: Take 3 more shots 2s apart ===');
    for (let i = 0; i < 3; i++) {
      await page.waitForTimeout(2000);
      await snap(`delayed_${i}`);
      const currentUrl = page.url();
      const currentBody = await page.evaluate(() => document.body.innerText.slice(0, 200));
      console.log(`  [${i+1}] URL: ${currentUrl} | Body: ${currentBody.replace(/\n/g, ' | ').slice(0, 100)}`);
    }

  } catch (err) {
    console.error('TEST CRASHED:', err.message);
    await snap('CRASH');
  }

  await browser.close();
  console.log('\n=== DONE ===');
})();