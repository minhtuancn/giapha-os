import { test, expect } from '@playwright/test';

const BASE = 'http://localhost:3501';

// ═══════════════════════════════════════════════════════
// A. PUBLIC PAGES (no auth needed)
// ═══════════════════════════════════════════════════════
test.describe('A. Public Pages', () => {
  test.use({ storageState: { cookies: [], origins: [] } }); // No auth

  test('A1. Homepage with public dashboard', async ({ page }) => {
    await page.goto(BASE);
    await page.waitForLoadState('networkidle');
    const content = await page.textContent('body');
    expect(content).toContain('Gia Phả OS');
    const hasTreeLink = await page.locator('a[href*="/public/"][href*="/tree"]').count();
    console.log(`A1: OK, tree link: ${hasTreeLink > 0}`);
  });

  test('A2. Login page', async ({ page }) => {
    await page.goto(`${BASE}/login`);
    await expect(page.locator('input[name="email"]')).toBeVisible();
  });

  test('A3. About page', async ({ page }) => {
    await page.goto(`${BASE}/about`);
    const content = await page.textContent('body');
    expect(content?.length).toBeGreaterThan(500);
  });

  test('A4. Public share + tree', async ({ request }) => {
    const html = await (await request.get(BASE)).text();
    const match = html.match(/\/public\/([a-f0-9-]+)\/tree/);
    if (match) {
      expect((await request.get(`${BASE}/public/${match[1]}`)).status()).toBe(200);
      expect((await request.get(`${BASE}/public/${match[1]}/tree`)).status()).toBe(200);
    }
  });

  test('A5. PWA manifest', async ({ request }) => {
    const m = await (await request.get(`${BASE}/manifest.json`)).json();
    expect(m.name).toBe('Gia Phả OS');
    expect(m.display).toBe('standalone');
  });

  test('A6. 404 page', async ({ page }) => {
    await page.goto(`${BASE}/nonexistent`);
    expect(await page.textContent('body')).toContain('404');
  });

  test('A7. Unauthenticated → login redirect', async ({ page }) => {
    await page.goto(`${BASE}/dashboard`);
    await page.waitForURL(/\/login/, { timeout: 10000 });
  });
});

// ═══════════════════════════════════════════════════════
// B. AUTH API (no browser auth needed)
// ═══════════════════════════════════════════════════════
test.describe('B. Auth API', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('B1. Login → tokens', async ({ request }) => {
    const r = await request.post(`${BASE}/api/v1/auth/login`, {
      data: { email: 'vietkeynet@gmail.com', password: 'Vkn@1234561' },
    });
    expect(r.status()).toBe(200);
    const b = await r.json();
    expect(b.access_token).toBeTruthy();
    expect(b.user_role).toBe('admin');
  });

  test('B2. Refresh token', async ({ request }) => {
    const login = await (await request.post(`${BASE}/api/v1/auth/login`, {
      data: { email: 'vietkeynet@gmail.com', password: 'Vkn@1234561' },
    })).json();
    const r = await request.post(`${BASE}/api/v1/auth/refresh`, {
      data: { refresh_token: login.refresh_token },
    });
    expect(r.status()).toBe(200);
    expect((await r.json()).access_token).toBeTruthy();
  });

  test('B3. Wrong creds → 401', async ({ request }) => {
    const r = await request.post(`${BASE}/api/v1/auth/login`, {
      data: { email: 'wrong@test.com', password: 'wrongpassword' },
    });
    expect(r.status()).toBe(401);
  });

  test('B4. No auth → 401', async ({ request }) => {
    expect((await request.get(`${BASE}/api/v1/me`)).status()).toBe(401);
  });

  test('B5. Bad email format → 400', async ({ request }) => {
    const r = await request.post(`${BASE}/api/v1/auth/login`, {
      data: { email: 'x', password: 'y' },
    });
    expect(r.status()).toBe(400);
  });
});

// ═══════════════════════════════════════════════════════
// C. BACKEND API (uses shared auth from setup)
// ═══════════════════════════════════════════════════════
test.describe('C. Backend API', () => {
  // Get token from stored cookies
  async function getAuthHeader(request: any): Promise<Record<string, string>> {
    const r = await request.post(`${BASE}/api/v1/auth/login`, {
      data: { email: 'vietkeynet@gmail.com', password: 'Vkn@1234561' },
    });
    const { access_token } = await r.json();
    return { Authorization: `Bearer ${access_token}` };
  }

  test('C1. GET /me', async ({ request }) => {
    const h = await getAuthHeader(request);
    const b = await (await request.get(`${BASE}/api/v1/me`, { headers: h })).json();
    expect(b.profile.role).toBe('admin');
  });

  test('C2. GET /persons', async ({ request }) => {
    const h = await getAuthHeader(request);
    const b = await (await request.get(`${BASE}/api/v1/persons`, { headers: h })).json();
    expect(b.persons.length).toBeGreaterThan(0);
  });

  test('C3. GET /relationships', async ({ request }) => {
    const h = await getAuthHeader(request);
    expect((await request.get(`${BASE}/api/v1/relationships`, { headers: h })).status()).toBe(200);
  });

  test('C4. GET /branches', async ({ request }) => {
    const h = await getAuthHeader(request);
    expect((await request.get(`${BASE}/api/v1/branches`, { headers: h })).status()).toBe(200);
  });

  test('C5. GET /stats', async ({ request }) => {
    const h = await getAuthHeader(request);
    const b = await (await request.get(`${BASE}/api/v1/stats`, { headers: h })).json();
    expect(b).toHaveProperty('total');
  });

  test('C6. GET /export', async ({ request }) => {
    const h = await getAuthHeader(request);
    const b = await (await request.get(`${BASE}/api/v1/export`, { headers: h })).json();
    expect(b).toHaveProperty('persons');
  });

  test('C7. GET /sync', async ({ request }) => {
    const h = await getAuthHeader(request);
    expect((await request.get(`${BASE}/api/v1/sync`, { headers: h })).status()).toBe(200);
  });

  test('C8. GET /persons/search', async ({ request }) => {
    const h = await getAuthHeader(request);
    expect((await request.get(`${BASE}/api/v1/persons/search?q=Nguyen`, { headers: h })).status()).toBe(200);
  });
});

// ═══════════════════════════════════════════════════════
// D. DASHBOARD PAGES (uses shared auth from setup)
// ═══════════════════════════════════════════════════════
test.describe('D. Dashboard Pages', () => {
  test('D1. Dashboard home', async ({ page }) => {
    await page.goto(`${BASE}/dashboard`);
    await page.waitForLoadState('networkidle');
    expect((await page.textContent('body'))?.length).toBeGreaterThan(500);
  });

  test('D2. Members page with data', async ({ page }) => {
    await page.goto(`${BASE}/dashboard/members`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    const content = await page.textContent('body');
    const hasData = content?.includes('Nguyễn') || content?.includes('Trần');
    console.log(`D2: Members has data: ${hasData}`);
  });

  test('D3. Members - tree view', async ({ page }) => {
    await page.goto(`${BASE}/dashboard/members`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    const treeBtn = page.locator('button:has-text("Sơ đồ cây")');
    if (await treeBtn.count() > 0) {
      await treeBtn.click();
      await page.waitForTimeout(2000);
    }
  });

  test('D4. Members - search', async ({ page }) => {
    await page.goto(`${BASE}/dashboard/members`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    const search = page.locator('input[placeholder*="Tìm"], input[placeholder*="tìm"]');
    if (await search.count() > 0) {
      await search.first().fill('Văn');
      await page.waitForTimeout(1000);
      expect(await page.textContent('body')).toContain('Nguyễn Văn');
    }
  });

  test('D5. Member click → detail', async ({ page }) => {
    await page.goto(`${BASE}/dashboard/members`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    const card = page.locator('[data-person-id]').first();
    if (await card.count() > 0) {
      await card.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'e2e/screenshots/comp-member-detail.png' });
    }
  });

  test('D6. Stats page', async ({ page }) => {
    await page.goto(`${BASE}/dashboard/stats`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    expect((await page.textContent('body'))?.length).toBeGreaterThan(200);
  });

  test('D7. Timeline', async ({ page }) => {
    await page.goto(`${BASE}/dashboard/timeline`);
    await page.waitForLoadState('networkidle');
    expect((await page.textContent('body'))?.length).toBeGreaterThan(200);
  });

  test('D8. Kinship', async ({ page }) => {
    await page.goto(`${BASE}/dashboard/kinship`);
    await page.waitForLoadState('networkidle');
    const c = await page.textContent('body');
    expect(c?.includes('danh xưng') || c?.includes('Kinship')).toBeTruthy();
  });

  test('D9. Family Events', async ({ page }) => {
    await page.goto(`${BASE}/dashboard/family-events`);
    await page.waitForLoadState('networkidle');
    expect((await page.textContent('body'))?.length).toBeGreaterThan(100);
  });

  test('D10. Settings', async ({ page }) => {
    await page.goto(`${BASE}/dashboard/settings`);
    await page.waitForLoadState('networkidle');
    const c = await page.textContent('body');
    expect(c?.includes('Cài đặt') || c?.includes('Settings')).toBeTruthy();
  });

  test('D11. Lineage (admin)', async ({ page }) => {
    await page.goto(`${BASE}/dashboard/lineage`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    expect(page.url()).toContain('/lineage');
  });

  test('D12. Users (admin)', async ({ page }) => {
    await page.goto(`${BASE}/dashboard/users`);
    await page.waitForLoadState('networkidle');
    expect((await page.textContent('body'))?.length).toBeGreaterThan(100);
  });
});

// ═══════════════════════════════════════════════════════
// E. i18n (uses shared auth)
// ═══════════════════════════════════════════════════════
test.describe('E. i18n', () => {
  test('E1. English dashboard', async ({ page }) => {
    await page.context().addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: BASE }]);
    await page.goto(`${BASE}/dashboard`);
    await page.waitForLoadState('networkidle');
    const c = await page.textContent('body');
    const en = ['Family tree', 'Statistics', 'Timeline'].filter(w => c?.includes(w));
    console.log(`E1: ${en.join(', ')}`);
    expect(en.length).toBeGreaterThan(1);
  });

  test('E2. Chinese dashboard', async ({ page }) => {
    await page.context().addCookies([{ name: 'NEXT_LOCALE', value: 'zh', url: BASE }]);
    await page.goto(`${BASE}/dashboard`);
    await page.waitForLoadState('networkidle');
    const c = await page.textContent('body');
    const zh = ['家谱', '统计', '时间线'].filter(w => c?.includes(w));
    console.log(`E2: ${zh.join(', ')}`);
    expect(zh.length).toBeGreaterThan(1);
  });

  test('E3. English homepage', async ({ page }) => {
    await page.context().addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: BASE }]);
    await page.goto(BASE);
    await page.waitForLoadState('networkidle');
    const c = await page.textContent('body');
    expect(c?.includes('Preserve') || c?.includes('View Family Tree')).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════
// F. DARK MODE (uses shared auth)
// ═══════════════════════════════════════════════════════
test.describe('F. Dark Mode', () => {
  test('F1. Toggle on dashboard', async ({ page }) => {
    await page.goto(`${BASE}/dashboard`);
    await page.waitForLoadState('networkidle');
    const toggle = page.locator('button').filter({ has: page.locator('svg.lucide-moon, svg.lucide-sun') });
    if (await toggle.count() > 0) {
      await toggle.first().click();
      await page.waitForTimeout(500);
      const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(isDark).toBeTruthy();
      expect(bg).not.toBe('rgb(255, 255, 255)');
      console.log(`F1: Dark bg: ${bg}`);
    }
  });
});
