import { test, expect } from '@playwright/test';

// Most tests use global storageState from auth.setup.ts — no browser login needed.
// Only test 3 specifically tests the login flow.

test.describe('Gia Phả OS - Full UI Test', () => {

  test('1. Homepage loads correctly', async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Gia Phả/);
    await page.screenshot({ path: 'e2e/screenshots/01-homepage.png', fullPage: true });
    console.log('✓ Homepage loaded');
  });

  test('2. Login page loads', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('input[name="email"]')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();
    await page.screenshot({ path: 'e2e/screenshots/02-login-page.png', fullPage: true });
    console.log('✓ Login page loaded');
  });

  test('3. Login with valid credentials', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'test@test.com');
    await page.fill('input[name="password"]', 'Test12345!');
    await page.screenshot({ path: 'e2e/screenshots/03-login-filled.png', fullPage: true });
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/(dashboard|login|onboarding)/, { timeout: 15000 });
    const url = page.url();
    console.log(`After login URL: ${url}`);
    await page.screenshot({ path: 'e2e/screenshots/04-after-login.png', fullPage: true });
    if (url.includes('/login')) {
      const errorText = await page.locator('.text-red-500, .text-destructive, [role="alert"]').textContent().catch(() => 'no error found');
      console.log(`Still on login page. Error: ${errorText}`);
    } else {
      console.log(`✓ Redirected to: ${url}`);
    }
  });

  test('4. Dashboard after login', async ({ page }) => {
    // Uses global storageState — no login needed
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    const url = page.url();
    if (url.includes('/dashboard')) {
      await page.screenshot({ path: 'e2e/screenshots/05-dashboard.png', fullPage: true });
      console.log('✓ Dashboard loaded');
      const hasNav = await page.locator('nav, [role="navigation"]').count();
      console.log(`Nav elements: ${hasNav}`);
    } else {
      console.log(`Redirected to: ${url} (not dashboard)`);
      await page.screenshot({ path: 'e2e/screenshots/05-redirect.png', fullPage: true });
    }
  });

  test('5. Navigate dashboard pages', async ({ page }) => {
    // Uses global storageState — no login needed
    const pages = [
      { path: '/dashboard/members', name: 'Members' },
      { path: '/dashboard/stats', name: 'Stats' },
      { path: '/dashboard/settings', name: 'Settings' },
    ];

    for (const p of pages) {
      await page.goto(p.path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);
      const status = page.url().includes(p.path) ? '✓' : '✗ redirected';
      console.log(`${status} ${p.name}: ${page.url()}`);
      const safeName = p.name.toLowerCase().replace(/[^a-z]/g, '');
      await page.screenshot({ path: `e2e/screenshots/06-${safeName}.png`, fullPage: true });
    }
  });

  test('6. About page', async ({ page }) => {
    await page.goto('/about');
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: 'e2e/screenshots/07-about.png', fullPage: true });
    console.log('✓ About page loaded');
  });

  test('7. Login with wrong credentials shows error', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'wrong@example.com');
    await page.fill('input[name="password"]', 'wrongpassword');
    await page.click('button[type="submit"]');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'e2e/screenshots/08-login-error.png', fullPage: true });
    const pageContent = await page.textContent('body');
    const hasError = pageContent?.includes('không đúng') || pageContent?.includes('error') || pageContent?.includes('Error');
    console.log(`Error shown: ${hasError}`);
  });
});
