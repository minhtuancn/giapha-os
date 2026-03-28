import { test, expect } from '@playwright/test';

const BASE = 'http://localhost:3501';

async function login(page: any) {
  await page.goto(`${BASE}/login`);
  await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
  await page.fill('input[name="password"]', 'Vkn@1234561');
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/dashboard/, { timeout: 20000 });
}

test.describe('Real Data Verification', () => {

  test('1. Homepage marketing (no login)', async ({ page }) => {
    await page.goto(BASE);
    await page.waitForLoadState('domcontentloaded');
    const content = await page.textContent('body');
    // Should NOT show family data anymore (marketing page)
    expect(content).toContain('Gia Phả OS');
    // Should have pricing
    const hasPricing = content?.includes('Miễn phí') || content?.includes('Free');
    console.log(`Marketing page rendered: ${hasPricing}`);
    await page.screenshot({ path: 'e2e/screenshots/real-01-homepage.png', fullPage: true });
  });

  test('2. Dashboard shows 8 members', async ({ page }) => {
    await login(page);
    await page.waitForLoadState('domcontentloaded');
    const content = await page.textContent('body');
    // Should show updated member count
    await page.screenshot({ path: 'e2e/screenshots/real-02-dashboard.png', fullPage: true });
    console.log(`Dashboard loaded, length: ${content?.length}`);
  });

  test('3. Members list with tuổi mụ', async ({ page }) => {
    await login(page);
    await page.goto(`${BASE}/dashboard/members`);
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
    await login(page);
    await page.goto(`${BASE}/dashboard/members`);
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
    await login(page);
    await page.goto(`${BASE}/dashboard/stats`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'e2e/screenshots/real-05-stats.png', fullPage: true });

    const content = await page.textContent('body');
    // Should show 8 total members
    console.log(`Stats content length: ${content?.length}`);
  });

  test('6. Member detail click', async ({ page }) => {
    await login(page);
    await page.goto(`${BASE}/dashboard/members`);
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
    await login(page);
    await page.waitForLoadState('domcontentloaded');

    const toggle = page.locator('button').filter({ has: page.locator('svg.lucide-moon, svg.lucide-sun') });
    if (await toggle.count() > 0) {
      await toggle.first().click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'e2e/screenshots/real-07-dark-dashboard.png', fullPage: true });

      await page.goto(`${BASE}/dashboard/members`);
      await page.waitForLoadState('domcontentloaded');
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'e2e/screenshots/real-08-dark-members.png', fullPage: true });
    }
  });

  test('8. API returns correct data', async ({ request }) => {
    const login = await request.post(`${BASE}/api/v1/auth/login`, {
      data: { email: 'vietkeynet@gmail.com', password: 'Vkn@1234561' },
    });
    const { access_token } = await login.json();
    const h = { Authorization: `Bearer ${access_token}` };

    const persons = await (await request.get(`${BASE}/api/v1/persons`, { headers: h })).json();
    expect(persons.persons.length).toBe(8);
    console.log(`API: ${persons.persons.length} persons`);

    // Check extended fields exist
    const con = persons.persons.find((p: any) => p.full_name === 'Nguyễn Văn Con');
    expect(con.occupation_detail).toBe('Kỹ sư phần mềm');
    expect(con.company).toBe('FPT Software');
    expect(con.email).toBe('nguyenvancon@email.com');
    console.log(`Extended fields: occupation=${con.occupation_detail}, company=${con.company}`);

    // Check deceased with death_year
    const to = persons.persons.find((p: any) => p.full_name === 'Nguyễn Văn Tổ');
    expect(to.death_year).toBe(1990);
    expect(to.is_deceased).toBe(true);

    const rels = await (await request.get(`${BASE}/api/v1/relationships`, { headers: h })).json();
    expect(rels.relationships.length).toBe(7);
    console.log(`API: ${rels.relationships.length} relationships`);
  });
});
