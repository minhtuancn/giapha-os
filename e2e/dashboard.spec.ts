import { expect, test } from '@playwright/test';

// Signed in through the storageState of auth.setup.ts, as a family editor.

test('dashboard loads for a signed-in user', async ({ page }) => {
  const response = await page.goto('/dashboard');
  expect(response?.status()).toBe(200);
  await page.waitForLoadState('networkidle');
  await expect(page).toHaveURL(/\/dashboard/);
});

for (const path of ['/admin', '/admin/kinship-terms']) {
  test(`${path} is closed to a family editor`, async ({ page }) => {
    await page.goto(path);
    await expect(page).not.toHaveURL(/\/admin/);
  });
}
