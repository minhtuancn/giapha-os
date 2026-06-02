import { test, expect } from '@playwright/test';

async function loginAsAdmin(page: any) {
  await page.goto('/login');
  await page.getByLabel(/email/i).fill('admin@giapha.test');
  await page.getByLabel(/mật khẩu/i).fill('admin12345');
  await page.getByRole('button', { name: /đăng nhập/i }).click();
  await page.waitForURL(/dashboard/, { timeout: 15000 });
}

test.describe('Dashboard (authenticated)', () => {
  test('dashboard loads after login', async ({ page }) => {
    await loginAsAdmin(page);
    await expect(page.locator('body')).toBeVisible();
  });

  test('admin dashboard accessible', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/admin');
    await expect(page.locator('body')).toBeVisible();
  });

  test('kinship terms page loads', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/admin/kinship-terms');
    await expect(page.locator('body')).toBeVisible();
  });
});
