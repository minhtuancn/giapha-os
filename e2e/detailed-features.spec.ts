import { test, expect } from '@playwright/test';

// All tests use global storageState from auth.setup.ts — no browser login needed.

test.describe('A. Ngôn ngữ / i18n', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test('A1. Chuyển sang English', async ({ page }) => {
    // Home page has PublicHeader with LanguageSwitcher
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // Click language button
    const langBtn = page.locator('button:has-text("Tiếng Việt")');
    await langBtn.click();
    await page.waitForTimeout(500);
    // Select English
    await page.locator('button:has-text("English")').click();
    await page.waitForTimeout(2000);
    await page.waitForLoadState('networkidle');

    const content = await page.textContent('body');
    const isEnglish = content?.includes('Members') || content?.includes('Dashboard') || content?.includes('Settings');
    console.log(`English mode: ${isEnglish}`);
    await page.screenshot({ path: 'e2e/screenshots/lang-01-english.png', fullPage: true });
  });

  test('A2. Chuyển sang 中文', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const langBtn = page.locator('button:has-text("Tiếng Việt"), button:has-text("English")');
    await langBtn.first().click();
    await page.waitForTimeout(500);
    await page.locator('button:has-text("漢字")').click();
    await page.waitForTimeout(2000);
    await page.waitForLoadState('networkidle');

    const content = await page.textContent('body');
    const isChinese = content?.includes('成员') || content?.includes('统计') || content?.includes('设置');
    console.log(`Chinese mode: ${isChinese}`);
    await page.screenshot({ path: 'e2e/screenshots/lang-02-chinese.png', fullPage: true });
  });

  test('A3. Quay lại Tiếng Việt', async ({ page }) => {
    // Set to English first via cookie
    await page.context().addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:8765' }]);
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const langBtn = page.locator('button:has-text("English")');
    await langBtn.click();
    await page.waitForTimeout(500);
    await page.locator('button:has-text("Tiếng Việt")').click();
    await page.waitForTimeout(2000);
    await page.waitForLoadState('networkidle');

    const content = await page.textContent('body');
    const isVietnamese = content?.includes('Thành viên') || content?.includes('Thống kê');
    console.log(`Vietnamese mode: ${isVietnamese}`);
    await page.screenshot({ path: 'e2e/screenshots/lang-03-vietnamese.png', fullPage: true });
  });
});

test.describe('B. Giao diện / UI', () => {
  test('B1. Dark mode', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    // Theme control is now inside HeaderMenu (profile dropdown)
    const profileButton = page.getByRole('button', { name: /Tài khoản|Account|账户/i });
    if (await profileButton.count() > 0) {
      await profileButton.click();
      await page.waitForTimeout(300);
    }

    const toggle = page.locator(
      'button[aria-label="Chế độ tối"], button[aria-label="Dark mode"], button[aria-label="暗色模式"]'
    );
    if (await toggle.count() > 0) {
      await toggle.first().click();
      await page.waitForTimeout(1000);

      const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      console.log(`Dark mode active: ${isDark}`);
      await page.screenshot({ path: 'e2e/screenshots/ui-01-dark.png', fullPage: true });

      // Go to members in dark mode
      await page.goto('/dashboard/members');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'e2e/screenshots/ui-02-dark-members.png', fullPage: true });
    } else {
      console.log('Dark mode toggle not found (mobile layout?)');
      await page.screenshot({ path: 'e2e/screenshots/ui-01-dark-skipped.png', fullPage: true });
    }
  });

  test('B2. Mobile 375px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: 'e2e/screenshots/ui-03-mobile-dashboard.png', fullPage: true });

    await page.goto('/dashboard/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'e2e/screenshots/ui-04-mobile-members.png', fullPage: true });
  });

  test('B3. Tablet 768px', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: 'e2e/screenshots/ui-05-tablet-dashboard.png', fullPage: true });

    await page.goto('/dashboard/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'e2e/screenshots/ui-06-tablet-members.png', fullPage: true });
  });

  test('B4. Desktop 1920px', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: 'e2e/screenshots/ui-07-desktop-dashboard.png', fullPage: true });

    await page.goto('/dashboard/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'e2e/screenshots/ui-08-desktop-members.png', fullPage: true });
  });
});

test.describe('C. Chi tiết tính năng', () => {
  test('C1. Members - 3 views (Danh sách, Sơ đồ, Mindmap)', async ({ page }) => {
    await page.goto('/dashboard/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // List view (default)
    await page.screenshot({ path: 'e2e/screenshots/feat-01-list.png', fullPage: true });

    // Tree view
    const treeBtn = page.locator('button:has-text("Sơ đồ cây")');
    if (await treeBtn.count() > 0) {
      await treeBtn.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'e2e/screenshots/feat-02-tree.png', fullPage: true });
    }

    // Mindmap view
    const mindmapBtn = page.locator('button:has-text("Mindmap")');
    if (await mindmapBtn.count() > 0) {
      await mindmapBtn.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'e2e/screenshots/feat-03-mindmap.png', fullPage: true });
    }
  });

  test('C2. Members - Filter & Search', async ({ page }) => {
    await page.goto('/dashboard/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Search
    const search = page.locator('input[placeholder*="Tìm"], input[placeholder*="tìm"]');
    if (await search.count() > 0) {
      await search.first().fill('Văn');
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'e2e/screenshots/feat-04-search-van.png', fullPage: true });

      const content = await page.textContent('body');
      const results = ['Nguyễn Văn Tổ', 'Nguyễn Văn Cha', 'Nguyễn Văn Con'].filter(n => content?.includes(n));
      console.log(`Search "Văn" found: ${results.join(', ')}`);

      // Clear search
      await search.first().fill('');
      await page.waitForTimeout(500);
    }

    // Filter by generation
    const genFilter = page.locator('select, [data-filter="generation"]');
    if (await genFilter.count() > 0) {
      console.log('Generation filter found');
    }
  });

  test('C3. Stats - Charts render', async ({ page }) => {
    await page.goto('/dashboard/stats');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'e2e/screenshots/feat-05-stats.png', fullPage: true });

    const content = await page.textContent('body');
    const hasStats = content?.includes('Tổng thành viên') || content?.includes('Total');
    const hasPieChart = content?.includes('Nam') && content?.includes('Nữ');
    console.log(`Stats rendered: ${hasStats}, Gender chart: ${hasPieChart}`);
  });

  test('C4. Timeline - Events display', async ({ page }) => {
    await page.goto('/dashboard/timeline');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'e2e/screenshots/feat-06-timeline.png', fullPage: true });

    const content = await page.textContent('body');
    const hasTimeline = content?.includes('Nguyễn Văn Tổ') || content?.includes('Dòng Thời Gian');
    console.log(`Timeline has data: ${hasTimeline}`);
  });

  test('C5. Kinship - Lookup tool', async ({ page }) => {
    await page.goto('/dashboard/kinship');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    const content = await page.textContent('body');
    const hasKinship = content?.includes('Tra cứu danh xưng') || content?.includes('Kinship');
    console.log(`Kinship page rendered: ${hasKinship}`);

    // Try selecting persons
    const selectA = page.locator('input[placeholder*="Chọn"], [data-testid="person-a"]').first();
    if (await selectA.count() > 0) {
      await selectA.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'e2e/screenshots/feat-07-kinship-select.png', fullPage: true });
    } else {
      await page.screenshot({ path: 'e2e/screenshots/feat-07-kinship.png', fullPage: true });
    }
  });

  test('C6. Family Events', async ({ page }) => {
    await page.goto('/dashboard/family-events');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'e2e/screenshots/feat-08-family-events.png', fullPage: true });

    const content = await page.textContent('body');
    console.log(`Family events: ${content?.includes('Sự kiện') ? 'rendered' : 'empty'}`);
  });

  test('C7. Settings - All tabs', async ({ page }) => {
    await page.goto('/dashboard/settings');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'e2e/screenshots/feat-09-settings.png', fullPage: true });

    // Check settings sub-pages
    const settingsLinks = [
      { path: '/dashboard/settings/invitations', name: 'Invitations' },
    ];

    for (const link of settingsLinks) {
      await page.goto(link.path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);
      const safeName = link.name.toLowerCase();
      await page.screenshot({ path: `e2e/screenshots/feat-10-settings-${safeName}.png`, fullPage: true });
      console.log(`Settings ${link.name}: ${page.url().includes(link.path) ? 'OK' : 'redirected'}`);
    }
  });

  test('C8. Lineage management', async ({ page }) => {
    await page.goto('/dashboard/lineage');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'e2e/screenshots/feat-11-lineage.png', fullPage: true });

    const content = await page.textContent('body');
    const hasLineage = content?.includes('Thứ tự') || content?.includes('Lineage') || content?.includes('gia phả');
    console.log(`Lineage page: ${hasLineage ? 'rendered' : 'empty/error'}`);
  });

  test('C9. PWA manifest check', async ({ page }) => {
    const resp = await page.goto('/manifest.webmanifest');
    const manifest = await resp?.json();
    console.log(`PWA name: ${manifest?.name}`);
    console.log(`PWA display: ${manifest?.display}`);
    console.log(`PWA start: ${manifest?.start_url}`);
    console.log(`PWA icons: ${manifest?.icons?.length}`);
    expect(manifest?.name).toBe('Gia Tộc Số');
    expect(manifest?.display).toBe('standalone');
  });
});
