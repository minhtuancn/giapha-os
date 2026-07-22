import { test, expect } from '@playwright/test';

// All tests use global storageState from auth.setup.ts — no browser login needed.

test.describe('Gia Phả OS - Full Feature Test', () => {

  test('1. Homepage', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Gia Phả/);
    await page.screenshot({ path: 'e2e/screenshots/full-01-homepage.png', fullPage: true });
  });

  test('2. Dashboard', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'e2e/screenshots/full-02-dashboard.png', fullPage: true });
    const title = await page.textContent('body');
    console.log(`Dashboard has content: ${(title?.length || 0) > 100}`);
  });

  test('3. Members page loads persons', async ({ page }) => {
    await page.goto('/dashboard/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'e2e/screenshots/full-03-members.png', fullPage: true });
    const content = await page.textContent('body');
    const hasPersons = content?.includes('Nguyễn') || content?.includes('Trần');
    console.log(`Members has person data: ${hasPersons}`);
  });

  test('4. Lineage page (admin)', async ({ page }) => {
    await page.goto('/dashboard/lineage');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'e2e/screenshots/full-04-lineage.png', fullPage: true });
    const url = page.url();
    console.log(`Lineage page URL: ${url}`);
  });

  test('5. Stats page', async ({ page }) => {
    await page.goto('/dashboard/stats');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'e2e/screenshots/full-05-stats.png', fullPage: true });
    const content = await page.textContent('body');
    console.log(`Stats has content: ${(content?.length || 0) > 100}`);
  });

  test('6. Settings page', async ({ page }) => {
    await page.goto('/dashboard/settings');
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: 'e2e/screenshots/full-06-settings.png', fullPage: true });
    const content = await page.textContent('body');
    const hasSettings = content?.includes('Cài đặt') || content?.includes('Settings');
    console.log(`Settings rendered: ${hasSettings}`);
  });

  test('7. Family Events page', async ({ page }) => {
    await page.goto('/dashboard/family-events');
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: 'e2e/screenshots/full-07-events.png', fullPage: true });
    const url = page.url();
    console.log(`Events page URL: ${url}`);
  });

  test('8. About page', async ({ page }) => {
    await page.goto('/about');
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: 'e2e/screenshots/full-08-about.png', fullPage: true });
  });
});
