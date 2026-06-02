import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('shows login page', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: /đăng nhập/i })).toBeVisible();
  });

  test('shows error for invalid credentials', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('wrong@test.com');
    await page.getByLabel(/mật khẩu/i).fill('wrongpass');
    await page.getByRole('button', { name: /đăng nhập/i }).click();
    await expect(page.getByText(/email hoặc mật khẩu/i)).toBeVisible({ timeout: 10000 });
  });

  test('can register and login as admin', async ({ page }) => {
    await page.goto('/login');
    await page.getByText(/đăng ký/i).click();
    await page.getByLabel(/email/i).fill('e2e-admin@test.com');
    await page.getByLabel(/mật khẩu/i).fill('e2e-test-password');
    await page.getByLabel(/xác nhận/i).fill('e2e-test-password');
    await page.getByRole('button', { name: /đăng ký/i }).click();
    await expect(page).toHaveURL(/dashboard/, { timeout: 15000 });
  });
});
