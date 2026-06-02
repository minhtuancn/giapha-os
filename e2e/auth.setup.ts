import { test as setup } from '@playwright/test';

const BASE_URL = 'http://localhost:8765';

setup('authenticate', async ({ page }) => {
  await page.goto(`${BASE_URL}/login`);
  await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
  await page.fill('input[name="password"]', 'Vkn@1234561');
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/dashboard/, { timeout: 20000 });

  // Save auth state (cookies + localStorage)
  await page.context().storageState({ path: 'e2e/.auth/user.json' });
});
