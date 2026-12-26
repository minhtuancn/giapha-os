import { test, expect } from '@playwright/test';

// The home page of a signed-in user is a dashboard; these are about the public one.
test.use({ storageState: { cookies: [], origins: [] } });

test('Homepage shows public dashboard (no login)', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading', { name: /Gia Tộc Số/i })).toBeVisible();
  await page.screenshot({ path: 'e2e/screenshots/homepage-public.png', fullPage: true });
  console.log(`URL: ${page.url()}`);
});

test('Homepage mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  // Page renders without crashing at 375px
  await expect(page.getByRole('heading', { name: /Gia Tộc Số/i })).toBeVisible();
  await page.screenshot({ path: 'e2e/screenshots/homepage-public-mobile.png', fullPage: true });
});

test('Public share page', async ({ page }) => {
  const resp = await page.goto('/public/ba5d134d-8014-4d20-a1aa-5ed4be65fd07');
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: 'e2e/screenshots/public-share.png', fullPage: true });
  console.log(`Public share status: ${resp?.status()}`);
  console.log(`Public share URL: ${page.url()}`);
});
