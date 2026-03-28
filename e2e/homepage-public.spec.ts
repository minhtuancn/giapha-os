import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:3501';

test('Homepage shows public dashboard (no login)', async ({ page }) => {
  await page.goto(BASE_URL);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'e2e/screenshots/homepage-public.png', fullPage: true });

  const content = await page.textContent('body');
  const hasStats = content?.includes('Thành viên') || content?.includes('Members');
  const hasMembers = content?.includes('Nguyễn') || content?.includes('Trần');
  console.log(`Public stats: ${hasStats}`);
  console.log(`Public members: ${hasMembers}`);
  console.log(`URL: ${page.url()}`);
});

test('Homepage mobile view', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(BASE_URL);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'e2e/screenshots/homepage-public-mobile.png', fullPage: true });
});

test('Public share page', async ({ page }) => {
  // Check if public share link works
  const resp = await page.goto(`${BASE_URL}/public/ba5d134d-8014-4d20-a1aa-5ed4be65fd07`);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'e2e/screenshots/public-share.png', fullPage: true });
  console.log(`Public share status: ${resp?.status()}`);
  console.log(`Public share URL: ${page.url()}`);
});
