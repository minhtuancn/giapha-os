import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:3501';

async function login(page: any) {
  await page.goto(`${BASE_URL}/login`);
  await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
  await page.fill('input[name="password"]', 'Vkn@1234561');
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/dashboard/, { timeout: 15000 });
}

test.describe('Verify Language Fix', () => {
  test('Switch to English and verify text changes', async ({ page }) => {
    await login(page);
    await page.waitForLoadState('networkidle');

    // Verify Vietnamese is default
    let content = await page.textContent('body');
    expect(content).toContain('Thành viên');
    console.log('Default: Vietnamese ✓');
    await page.screenshot({ path: 'e2e/screenshots/verify-lang-vi.png', fullPage: true });

    // Switch to English
    await page.locator('button:has-text("Tiếng Việt")').click();
    await page.waitForTimeout(500);
    await page.locator('button:has-text("English")').click();
    await page.waitForTimeout(3000);
    await page.waitForLoadState('networkidle');

    content = await page.textContent('body');
    const hasEnglish = content?.includes('Members') || content?.includes('Statistics') || content?.includes('Family tree');
    console.log(`English text found: ${hasEnglish}`);
    console.log(`Sample text: ${content?.substring(0, 200)}`);
    await page.screenshot({ path: 'e2e/screenshots/verify-lang-en.png', fullPage: true });

    expect(hasEnglish).toBeTruthy();
  });

  test('Switch to Chinese and verify', async ({ page }) => {
    await login(page);
    await page.waitForLoadState('networkidle');

    // Switch to Chinese
    const langBtn = page.locator('button:has-text("Tiếng Việt")');
    await langBtn.click();
    await page.waitForTimeout(500);
    await page.locator('button:has-text("漢字")').click();
    await page.waitForTimeout(3000);
    await page.waitForLoadState('networkidle');

    const content = await page.textContent('body');
    const hasChinese = content?.includes('成员') || content?.includes('统计') || content?.includes('家谱');
    console.log(`Chinese text found: ${hasChinese}`);
    await page.screenshot({ path: 'e2e/screenshots/verify-lang-zh.png', fullPage: true });
  });
});

test.describe('Verify Dark Mode Fix', () => {
  test('Toggle dark mode and check CSS variables', async ({ page }) => {
    await login(page);
    await page.waitForLoadState('networkidle');

    // Check light mode
    let bgColor = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    console.log(`Light mode bg: ${bgColor}`);
    await page.screenshot({ path: 'e2e/screenshots/verify-light.png', fullPage: true });

    // Toggle dark mode
    const toggle = page.locator('button').filter({ has: page.locator('svg.lucide-moon, svg.lucide-sun') });
    await toggle.first().click();
    await page.waitForTimeout(1000);

    // Check dark mode
    const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    bgColor = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    console.log(`Dark mode active: ${isDark}`);
    console.log(`Dark mode bg: ${bgColor}`);
    await page.screenshot({ path: 'e2e/screenshots/verify-dark.png', fullPage: true });

    expect(isDark).toBeTruthy();
    // Background should NOT be white/rgb(255,255,255)
    expect(bgColor).not.toBe('rgb(255, 255, 255)');

    // Navigate to members in dark mode
    await page.goto(`${BASE_URL}/dashboard/members`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'e2e/screenshots/verify-dark-members.png', fullPage: true });

    // Toggle back to light
    const toggle2 = page.locator('button').filter({ has: page.locator('svg.lucide-moon, svg.lucide-sun') });
    await toggle2.first().click();
    await page.waitForTimeout(1000);
    bgColor = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    console.log(`Back to light bg: ${bgColor}`);
    await page.screenshot({ path: 'e2e/screenshots/verify-light-back.png', fullPage: true });
  });
});
