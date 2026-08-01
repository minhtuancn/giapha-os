import { test, expect } from '@playwright/test';

// All tests use global storageState from auth.setup.ts — no browser login needed.

test.describe('Feature Interactions', () => {

  test('1. Members - view toggle (list/card/tree)', async ({ page }) => {
    await page.goto('/dashboard/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Check for view toggle buttons
    const buttons = await page.locator('button, [role="tab"]').allTextContents();
    console.log('Available buttons/tabs:', buttons.filter(b => b.trim()).join(', '));

    // Try clicking card view if available
    const mindmapBtn = page.locator('button:has-text("Mindmap"), button:has-text("Sơ đồ"), [title*="map"]');
    if (await mindmapBtn.count() > 0) {
      await mindmapBtn.first().click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'e2e/screenshots/int-01-members-mindmap.png', fullPage: true });
      console.log('Switched to mindmap view');
    }

    await page.screenshot({ path: 'e2e/screenshots/int-01-members-views.png', fullPage: true });
  });

  test('2. Members - search', async ({ page }) => {
    await page.goto('/dashboard/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Find search input
    const searchInput = page.locator('input[placeholder*="Tìm"], input[placeholder*="tìm"], input[type="search"]');
    if (await searchInput.count() > 0) {
      await searchInput.first().fill('Nguyễn');
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'e2e/screenshots/int-02-search.png', fullPage: true });

      const content = await page.textContent('body');
      const hasResults = content?.includes('Nguyễn');
      console.log(`Search for "Nguyễn" found results: ${hasResults}`);
    } else {
      console.log('No search input found');
    }
  });

  test('3. Member detail modal', async ({ page }) => {
    await page.goto('/dashboard/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Click on first member card/row
    const memberLink = page.locator('a[href*="/dashboard/members/"], [data-person-id], .cursor-pointer').first();
    if (await memberLink.count() > 0) {
      await memberLink.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'e2e/screenshots/int-03-member-detail.png', fullPage: true });
      console.log(`After click URL: ${page.url()}`);
    } else {
      console.log('No clickable member found');
    }
  });

  test('4. Dark mode toggle', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');

    // Theme control is now inside HeaderMenu (profile dropdown)
    const profileButton = page.getByRole('button', { name: /Tài khoản|Account|账户/i });
    if (await profileButton.count() > 0) {
      await profileButton.click();
      await page.waitForTimeout(300);
    }

    const darkToggle = page.locator('button[aria-label="Chế độ tối"], button[aria-label="Dark mode"], button[aria-label="暗色模式"]');
    if (await darkToggle.count() > 0) {
      await darkToggle.first().click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'e2e/screenshots/int-04-darkmode.png', fullPage: true });
      console.log('Dark mode toggled');
    } else {
      console.log('No dark mode toggle found');
    }
  });

  test('5. Language switcher', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');

    // Language switcher is now inside HeaderMenu (profile dropdown)
    const profileButton = page.getByRole('button', { name: /Tài khoản|Account|账户/i });
    if (await profileButton.count() > 0) {
      await profileButton.click();
      await page.waitForTimeout(300);
    }

    const langBtn = page.locator('button:has-text("Tiếng Việt"), button:has-text("VI"), button:has-text("English"), button:has-text("中文"), button:has-text("漢字"), [data-lang]');
    if (await langBtn.count() > 0) {
      await langBtn.first().click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'e2e/screenshots/int-05-language.png', fullPage: true });
      console.log('Language menu opened');
    } else {
      console.log('No language switcher found');
    }
  });

  test('6. Timeline page', async ({ page }) => {
    await page.goto('/dashboard/timeline');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'e2e/screenshots/int-06-timeline.png', fullPage: true });
    const content = await page.textContent('body');
    console.log(`Timeline content length: ${content?.length}`);
  });

  test('7. Kinship lookup', async ({ page }) => {
    await page.goto('/dashboard/kinship');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'e2e/screenshots/int-07-kinship.png', fullPage: true });
    const url = page.url();
    console.log(`Kinship URL: ${url}`);
  });

  test('8. Family events page', async ({ page }) => {
    await page.goto('/dashboard/family-events');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'e2e/screenshots/int-08-family-events.png', fullPage: true });
    const content = await page.textContent('body');
    const hasEvents = content?.includes('Sự kiện') || content?.includes('event');
    console.log(`Family events rendered: ${hasEvents}`);
  });

  test('9. User profile dropdown', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');

    // Click user avatar/menu
    const avatar = page.locator('.rounded-full, [aria-label*="user"], [aria-label*="menu"]').last();
    if (await avatar.count() > 0) {
      await avatar.click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'e2e/screenshots/int-09-user-menu.png', fullPage: true });
      console.log('User menu opened');
    }
  });

  test('10. Responsive - mobile filters', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/dashboard/members?family=ho-nguyen-viet-nam&view=list');
    await page.waitForLoadState('networkidle');

    const advancedFilters = page.locator('[data-testid="advanced-filters"]');
    await expect(advancedFilters).toHaveClass(/hidden/);

    const filterToggle = page.locator('[aria-controls="member-advanced-filters"]');
    await expect(filterToggle).toBeVisible();
    await filterToggle.click();

    await expect(advancedFilters).not.toHaveClass(/hidden/);
    await page.screenshot({ path: 'e2e/screenshots/int-10-mobile-filters.png', fullPage: true });
    console.log('Mobile filters expanded');
  });
});
