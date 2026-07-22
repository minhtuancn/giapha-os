import { chromium } from '@playwright/test';

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 1280, height: 800 }
  });
  const page = await context.newPage();

  // Log ALL network requests
  const networkLog = [];
  page.on('request', req => {
    networkLog.push({ type: 'request', url: req.url(), method: req.method() });
  });
  page.on('response', async res => {
    const body = await res.text().catch(() => '[binary]');
    networkLog.push({ type: 'response', url: res.url(), status: res.status(), body: body.slice(0, 150) });
  });
  page.on('requestfailed', req => {
    networkLog.push({ type: 'requestfailed', url: req.url(), failure: req.failure()?.errorText });
  });

  // Capture console
  page.on('console', msg => {
    console.log(`[BROWSER ${msg.type().toUpperCase()}] ${msg.text()}`);
  });
  page.on('pageerror', err => {
    console.log(`[PAGE ERROR] ${err.message}`);
  });

  try {
    // Step 1: Load login page
    console.log('\n=== STEP 1: Load login page ===');
    await page.goto('https://giapha.go7s.net/login', { waitUntil: 'networkidle', timeout: 30000 });
    console.log(`URL: ${page.url()}`);
    console.log(`Title: ${await page.title()}`);

    // Check for any visible error on page
    const bodyText = await page.evaluate(() => document.body.innerText.slice(0, 500));
    console.log(`Body preview: ${bodyText.replace(/\n/g, ' | ').slice(0, 200)}`);

    // Check URL after load (does it redirect somewhere?)
    if (page.url() !== 'https://giapha.go7s.net/login') {
      console.log(`WARN: Login page redirected to ${page.url()}`);
    }

    // Step 2: Fill credentials
    console.log('\n=== STEP 2: Fill credentials ===');
    await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
    await page.fill('input[name="password"]', 'Vkn@181213');
    
    const emailVal = await page.inputValue('input[name="email"]');
    const passVal = await page.inputValue('input[name="password"]');
    console.log(`Email: ${emailVal} | Password set: ${passVal.length > 0}`);

    // Step 3: Capture state before submit
    console.log('\n=== STEP 3: Before submit ===');
    const beforeCookies = await context.cookies();
    const beforeLocal = await page.evaluate(() => Object.keys(localStorage));
    console.log(`Cookies before: ${beforeCookies.length}`);
    console.log(`localStorage keys before: ${beforeLocal.join(', ')}`);

    // Step 4: Submit and wait
    console.log('\n=== STEP 4: Submit form ===');
    const submitTime = Date.now();
    await page.click('button[type="submit"]');
    
    // Wait and check URL changes
    await page.waitForURL(/dashboard|families|login/, { timeout: 10000 }).catch(e => {
      console.log(`URL wait timeout: ${e.message}`);
    });
    
    const afterTime = Date.now();
    const timeDiff = afterTime - submitTime;
    console.log(`Time to redirect: ${timeDiff}ms`);
    console.log(`URL after submit: ${page.url()}`);

    // Wait a bit more for any async operations
    await page.waitForTimeout(3000);

    // Step 5: Check state after submit
    console.log('\n=== STEP 5: After submit ===');
    const afterUrl = page.url();
    console.log(`Final URL: ${afterUrl}`);

    const afterCookies = await context.cookies();
    const accessCookie = afterCookies.find(c => c.name === 'access_token');
    const refreshCookie = afterCookies.find(c => c.name === 'refresh_token');
    console.log(`access_token cookie: ${accessCookie ? 'SET (value=' + accessCookie.value.slice(0, 30) + '...)' : 'NOT SET'}`);
    console.log(`refresh_token cookie: ${refreshCookie ? 'SET' : 'NOT SET'}`);
    console.log(`Cookie secure: ${accessCookie?.secure}, sameSite: ${accessCookie?.sameSite}`);

    const afterLocal = await page.evaluate(() => ({
      access: !!localStorage.getItem('giapha_access_token'),
      refresh: !!localStorage.getItem('giapha_refresh_token'),
      accessVal: localStorage.getItem('giapha_access_token')?.slice(0, 40)
    }));
    console.log(`localStorage access_token: ${afterLocal.access ? 'SET (' + afterLocal.accessVal + '...)' : 'NOT SET'}`);

    // Step 6: Check for error message on page
    console.log('\n=== STEP 6: Check page content ===');
    const errorEl = await page.$('.text-red-700, .text-red-500, [class*="error"], [role="alert"]');
    if (errorEl) {
      const errorText = await errorEl.textContent();
      console.log(`ERROR ELEMENT FOUND: "${errorText}"`);
    }

    const pageContent = await page.evaluate(() => ({
      title: document.title,
      h1: document.querySelector('h1')?.textContent,
      h2: document.querySelector('h2')?.textContent,
      bodySnippet: document.body.innerText.slice(0, 300).replace(/\n/g, ' | '),
      loadingBtn: !!document.querySelector('button[type="submit"][disabled]'),
      // Check for role badge text
      badgeText: document.querySelector('[class*="px-2 py-0.5"]')?.textContent || 
                document.querySelector('[class*="rounded-full"]')?.textContent
    }));
    console.log(`Title: ${pageContent.title}`);
    console.log(`H1: ${pageContent.h1}`);
    console.log(`Loading button: ${pageContent.loadingBtn}`);
    console.log(`Body: ${pageContent.bodySnippet.slice(0, 200)}`);

    // Step 7: Screenshot
    await page.screenshot({ path: '/tmp/debug_login.png', fullPage: true });
    console.log('Screenshot saved: /tmp/debug_login.png');

    // Step 8: Network summary
    console.log('\n=== STEP 8: Network summary ===');
    const loginApiReqs = networkLog.filter(l => l.url?.includes('/api/v1/auth'));
    console.log('Auth API requests:');
    loginApiReqs.forEach(r => {
      if (r.type === 'response') {
        console.log(`  ${r.status} ${r.url.slice(0, 80)}`);
        if (r.body) console.log(`  Body: ${r.body}`);
      }
    });

    const failedReqs = networkLog.filter(l => l.type === 'requestfailed');
    if (failedReqs.length > 0) {
      console.log('Failed requests:');
      failedReqs.forEach(r => console.log(`  FAIL: ${r.url} - ${r.failure}`));
    }

  } catch (err) {
    console.error('TEST ERROR:', err.message);
    await page.screenshot({ path: '/tmp/debug_login_error.png' }).catch(() => {});
  }

  await browser.close();
  console.log('\n=== TEST COMPLETE ===');
})();