import { test as setup } from '@playwright/test';

const BASE_URL = 'http://localhost:8765';

setup('authenticate', async ({ page }) => {
  // Login via API directly, bypass UI for setup
  const response = await page.request.post(`${BASE_URL}/api/v1/auth/login`, {
    data: { email: 'admin@giapha.test', password: 'admin12345' },
  });
  const data = await response.json();

  // Set tokens in localStorage and cookies
  await page.goto(`${BASE_URL}/login`);
  await page.evaluate(({ token, refresh }) => {
    localStorage.setItem('access_token', token);
    localStorage.setItem('refresh_token', refresh);
    document.cookie = `access_token=${token}; path=/; max-age=3600`;
    document.cookie = `refresh_token=${refresh}; path=/; max-age=86400`;
  }, { token: data.access_token, refresh: data.refresh_token });

  // Navigate to dashboard
  await page.goto(`${BASE_URL}/dashboard`);
  await page.waitForLoadState('networkidle');

  // Save auth state (cookies + localStorage)
  await page.context().storageState({ path: 'e2e/.auth/user.json' });
});
