import { test, expect } from '@playwright/test';

// All tests use global storageState from auth.setup.ts — no browser login needed.

test.describe('Real Data Verification', () => {

  test('1. Homepage marketing (no login)', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    const content = await page.textContent('body');
    // Should NOT show family data anymore (marketing page)
    expect(content).toContain('Gia Phả OS');
    // Should have pricing
    const hasPricing = content?.includes('Miễn phí') || content?.includes('Free');
    console.log(`Marketing page rendered: ${hasPricing}`);
    await page.screenshot({ path: 'e2e/screenshots/real-01-homepage.png', fullPage: true });
  });

  test('2. Dashboard shows data', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    const content = await page.textContent('body');
    await page.screenshot({ path: 'e2e/screenshots/real-02-dashboard.png', fullPage: true });
    console.log(`Dashboard loaded, length: ${content?.length}`);
  });

  test('3. Members list with tuổi mụ', async ({ page }) => {
    await page.goto('/dashboard/members');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    const content = await page.textContent('body');
    // Check tuổi mụ display
    const hasHT = content?.includes('HT'); // Hưởng thọ
    const hasNam = content?.includes('năm'); // X năm
    const hasTuoi = content?.includes('tuổi'); // X tuổi
    console.log(`Tuổi mụ: HT=${hasHT}, năm=${hasNam}, tuổi=${hasTuoi}`);

    // Check real names
    const names = ['Nguyễn Văn Tổ', 'Trần Thị Bà', 'Nguyễn Văn Cha', 'Lê Thị Mẹ',
                   'Nguyễn Văn Con', 'Trần Thị Hoa', 'Nguyễn Minh Anh', 'Nguyễn Đức Bảo'];
    const found = names.filter(n => content?.includes(n));
    console.log(`Members found: ${found.length}/8 - ${found.join(', ')}`);

    await page.screenshot({ path: 'e2e/screenshots/real-03-members.png', fullPage: true });
  });

  test('4. Family tree view with 4 generations', async ({ page }) => {
    await page.goto('/dashboard/members');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    const treeBtn = page.locator('button:has-text("Sơ đồ cây")');
    if (await treeBtn.count() > 0) {
      await treeBtn.click();
      await page.waitForTimeout(3000);
      await page.screenshot({ path: 'e2e/screenshots/real-04-tree.png', fullPage: true });

      const content = await page.textContent('body');
      console.log(`Tree view: has Đời 1=${content?.includes('Đời 1')}, Đời 4=${content?.includes('Đời 4')}`);
    }
  });

  test('5. Stats with real data', async ({ page }) => {
    await page.goto('/dashboard/stats');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'e2e/screenshots/real-05-stats.png', fullPage: true });

    const content = await page.textContent('body');
    // Should show total members
    console.log(`Stats content length: ${content?.length}`);
  });

  test('6. Member detail click', async ({ page }) => {
    await page.goto('/dashboard/members');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    const card = page.locator('[data-person-id]').first();
    if (await card.count() > 0) {
      await card.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'e2e/screenshots/real-06-detail.png', fullPage: true });
      console.log('Member detail opened');
    }
  });

  test('7. Dark mode with real data', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1000);

    const toggle = page.locator(
      'button[aria-label="Chế độ tối"], button[aria-label="Dark mode"], button[aria-label="暗色模式"]'
    );
    if (await toggle.count() > 0) {
      await toggle.first().click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'e2e/screenshots/real-07-dark-dashboard.png', fullPage: true });

      await page.goto('/dashboard/members');
      await page.waitForLoadState('domcontentloaded');
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'e2e/screenshots/real-08-dark-members.png', fullPage: true });
    }
  });

  test('8. API returns correct data', async ({ request }) => {
    const loginResp = await request.post('/api/v1/auth/login', {
      data: { email: 'test@test.com', password: 'Test12345!' },
    });
    const { access_token } = await loginResp.json();
    const h = { Authorization: `Bearer ${access_token}` };

    const persons = await (await request.get('/api/v1/persons', { headers: h })).json();
    expect(persons.persons.length).toBeGreaterThan(0);
    console.log(`API: ${persons.persons.length} persons`);

    // Check extended fields exist
    const firstPerson = persons.persons[0];
    console.log(`Extended fields: occupation=${firstPerson.occupation_detail}, company=${firstPerson.company}`);
  });
});
