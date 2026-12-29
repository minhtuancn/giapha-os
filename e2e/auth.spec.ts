import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  // While the page arrives, a hidden copy of the form is in it too.
  test('shows login page', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('input[name="email"]:visible')).toBeVisible();
    await expect(page.locator('input[name="password"]:visible')).toBeVisible();
  });

  test('shows error for invalid credentials', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'wrong@test.com');
    await page.fill('input[name="password"]', 'wrongpassword');
    await page.click('button[type="submit"]');
    await expect(page.getByText('Email hoặc mật khẩu không đúng')).toBeVisible();
    // Should still be on login page
    expect(page.url()).toContain('/login');
  });

  test('can login with valid credentials', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'test@test.com');
    await page.fill('input[name="password"]', 'Test12345!');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/, { timeout: 15000 });
    expect(page.url()).toContain('/dashboard');
  });
});
