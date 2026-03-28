import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:3501';

test('Debug login flow', async ({ page }) => {
  // Enable console logging
  page.on('console', msg => console.log(`BROWSER: ${msg.type()} ${msg.text()}`));
  page.on('response', resp => {
    if (resp.url().includes('/api/') || resp.status() >= 300) {
      console.log(`RESP: ${resp.status()} ${resp.url()}`);
    }
  });

  // Go to login
  await page.goto(`${BASE_URL}/login`);

  // Fill and submit
  await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
  await page.fill('input[name="password"]', 'Vkn@1234561');
  await page.click('button[type="submit"]');

  // Wait a bit for the API call
  await page.waitForTimeout(5000);

  const url = page.url();
  console.log(`Current URL: ${url}`);

  // Check cookies
  const cookies = await page.context().cookies();
  console.log('Cookies:', cookies.map(c => `${c.name}=${c.value.substring(0, 20)}...`));

  // Check localStorage
  const accessToken = await page.evaluate(() => localStorage.getItem('giapha_access_token'));
  console.log(`localStorage access_token: ${accessToken ? accessToken.substring(0, 30) + '...' : 'null'}`);

  await page.screenshot({ path: 'e2e/screenshots/debug-after-login.png', fullPage: true });

  // Now try to go to dashboard directly
  if (!url.includes('/dashboard')) {
    console.log('Not on dashboard, trying manual navigation...');
    await page.goto(`${BASE_URL}/dashboard`);
    await page.waitForTimeout(3000);
    console.log(`After goto dashboard: ${page.url()}`);
    await page.screenshot({ path: 'e2e/screenshots/debug-dashboard.png', fullPage: true });
  }

  // Try members
  console.log('Navigating to members...');
  const resp = await page.goto(`${BASE_URL}/dashboard/members`, { waitUntil: 'domcontentloaded', timeout: 10000 }).catch(e => {
    console.log(`Members navigation error: ${e.message}`);
    return null;
  });
  if (resp) {
    console.log(`Members page: ${resp.status()} ${page.url()}`);
  }
  await page.screenshot({ path: 'e2e/screenshots/debug-members.png', fullPage: true });
});
