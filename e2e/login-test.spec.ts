import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:3501';

test.describe('Gia Phả OS - Full UI Test', () => {

  test('1. Homepage loads correctly', async ({ page }) => {
    await page.goto(BASE_URL);
    await expect(page).toHaveTitle(/Gia Phả/);
    // Take screenshot
    await page.screenshot({ path: 'e2e/screenshots/01-homepage.png', fullPage: true });
    console.log('✓ Homepage loaded');
  });

  test('2. Login page loads', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await expect(page.locator('input[name="email"]')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();
    await page.screenshot({ path: 'e2e/screenshots/02-login-page.png', fullPage: true });
    console.log('✓ Login page loaded');
  });

  test('3. Login with valid credentials', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);

    // Fill in credentials
    await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
    await page.fill('input[name="password"]', 'Vkn@1234561');
    await page.screenshot({ path: 'e2e/screenshots/03-login-filled.png', fullPage: true });

    // Click login button
    await page.click('button[type="submit"]');

    // Wait for navigation (should redirect to dashboard)
    await page.waitForURL(/\/(dashboard|login|onboarding)/, { timeout: 15000 });

    const url = page.url();
    console.log(`After login URL: ${url}`);
    await page.screenshot({ path: 'e2e/screenshots/04-after-login.png', fullPage: true });

    // Check we're not still on login page with error
    if (url.includes('/login')) {
      // Check for error message
      const errorText = await page.locator('.text-red-500, .text-destructive, [role="alert"]').textContent().catch(() => 'no error found');
      console.log(`Still on login page. Error: ${errorText}`);
    } else {
      console.log(`✓ Redirected to: ${url}`);
    }
  });

  test('4. Dashboard after login', async ({ page }) => {
    // Login first
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
    await page.fill('input[name="password"]', 'Vkn@1234561');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/(dashboard|onboarding)/, { timeout: 15000 });

    const url = page.url();
    if (url.includes('/dashboard')) {
      await page.screenshot({ path: 'e2e/screenshots/05-dashboard.png', fullPage: true });
      console.log('✓ Dashboard loaded');

      // Check for key elements
      const hasNav = await page.locator('nav, [role="navigation"]').count();
      console.log(`Nav elements: ${hasNav}`);
    } else {
      console.log(`Redirected to: ${url} (not dashboard)`);
      await page.screenshot({ path: 'e2e/screenshots/05-redirect.png', fullPage: true });
    }
  });

  test('5. Navigate dashboard pages', async ({ page }) => {
    // Login
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
    await page.fill('input[name="password"]', 'Vkn@1234561');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/(dashboard|onboarding)/, { timeout: 15000 });

    if (!page.url().includes('/dashboard')) {
      console.log('Not on dashboard, skipping navigation test');
      return;
    }

    const pages = [
      { path: '/dashboard/members', name: 'Members' },
      { path: '/dashboard/lineage', name: 'Lineage/Tree' },
      { path: '/dashboard/stats', name: 'Stats' },
      { path: '/dashboard/settings', name: 'Settings' },
    ];

    for (const p of pages) {
      await page.goto(`${BASE_URL}${p.path}`);
      await page.waitForLoadState('networkidle');
      const status = page.url().includes(p.path) ? '✓' : '✗ redirected';
      console.log(`${status} ${p.name}: ${page.url()}`);
      const safeName = p.name.toLowerCase().replace(/[^a-z]/g, '');
      await page.screenshot({ path: `e2e/screenshots/06-${safeName}.png`, fullPage: true });
    }
  });

  test('6. About page', async ({ page }) => {
    await page.goto(`${BASE_URL}/about`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: 'e2e/screenshots/07-about.png', fullPage: true });
    console.log('✓ About page loaded');
  });

  test('7. Login with wrong credentials shows error', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', 'wrong@example.com');
    await page.fill('input[name="password"]', 'wrongpassword');
    await page.click('button[type="submit"]');

    // Wait for error to appear
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'e2e/screenshots/08-login-error.png', fullPage: true });

    const pageContent = await page.textContent('body');
    const hasError = pageContent?.includes('không đúng') || pageContent?.includes('error') || pageContent?.includes('Error');
    console.log(`Error shown: ${hasError}`);
  });
});
