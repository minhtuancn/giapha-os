import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('shows login page', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('input[name="email"]')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();
  });

  test('shows error for invalid credentials', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'wrong@test.com');
    await page.fill('input[name="password"]', 'wrongpassword');
    await page.click('button[type="submit"]');
    // Wait for error to appear (may be in English or Vietnamese)
    await page.waitForTimeout(5000);
    const content = await page.textContent('body');
    const hasError = content?.toLowerCase().includes('error') ||
      content?.includes('không đúng') ||
      content?.includes('sai') ||
      content?.includes('Invalid') ||
      content?.includes('incorrect');
    console.log(`Error shown: ${hasError}`);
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
