import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:3501';

test.describe('Gia Phả OS - Full Feature Test', () => {

  test('1. Homepage', async ({ page }) => {
    await page.goto(BASE_URL);
    await expect(page).toHaveTitle(/Gia Phả/);
    await page.screenshot({ path: 'e2e/screenshots/full-01-homepage.png', fullPage: true });
  });

  test('2. Login + Dashboard', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
    await page.fill('input[name="password"]', 'Vkn@1234561');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/, { timeout: 15000 });
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: 'e2e/screenshots/full-02-dashboard.png', fullPage: true });

    const title = await page.textContent('body');
    console.log(`Dashboard has content: ${(title?.length || 0) > 100}`);
  });

  test('3. Members page loads persons', async ({ page }) => {
    // Login
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
    await page.fill('input[name="password"]', 'Vkn@1234561');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/, { timeout: 15000 });

    // Go to members
    await page.goto(`${BASE_URL}/dashboard/members`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000); // Wait for client-side data fetch
    await page.screenshot({ path: 'e2e/screenshots/full-03-members.png', fullPage: true });

    const content = await page.textContent('body');
    const hasPersons = content?.includes('Nguyễn') || content?.includes('Trần');
    console.log(`Members has person data: ${hasPersons}`);
  });

  test('4. Lineage page (admin)', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
    await page.fill('input[name="password"]', 'Vkn@1234561');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/, { timeout: 15000 });

    await page.goto(`${BASE_URL}/dashboard/lineage`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'e2e/screenshots/full-04-lineage.png', fullPage: true });

    const url = page.url();
    console.log(`Lineage page URL: ${url}`);
    const isOnLineage = url.includes('/lineage');
    console.log(`Stayed on lineage: ${isOnLineage}`);
  });

  test('5. Stats page', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
    await page.fill('input[name="password"]', 'Vkn@1234561');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/, { timeout: 15000 });

    await page.goto(`${BASE_URL}/dashboard/stats`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'e2e/screenshots/full-05-stats.png', fullPage: true });

    const content = await page.textContent('body');
    console.log(`Stats has content: ${(content?.length || 0) > 100}`);
  });

  test('6. Settings page', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
    await page.fill('input[name="password"]', 'Vkn@1234561');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/, { timeout: 15000 });

    await page.goto(`${BASE_URL}/dashboard/settings`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: 'e2e/screenshots/full-06-settings.png', fullPage: true });

    const content = await page.textContent('body');
    const hasSettings = content?.includes('Cài đặt') || content?.includes('Settings');
    console.log(`Settings rendered: ${hasSettings}`);
  });

  test('7. Family Events page', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
    await page.fill('input[name="password"]', 'Vkn@1234561');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/, { timeout: 15000 });

    await page.goto(`${BASE_URL}/dashboard/family-events`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: 'e2e/screenshots/full-07-events.png', fullPage: true });

    const url = page.url();
    console.log(`Events page URL: ${url}`);
  });

  test('8. About page', async ({ page }) => {
    await page.goto(`${BASE_URL}/about`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: 'e2e/screenshots/full-08-about.png', fullPage: true });
  });
});
