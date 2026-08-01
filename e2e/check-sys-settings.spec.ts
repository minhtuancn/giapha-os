import { test } from '@playwright/test';

test('debug system settings page', async ({ page }) => {
  // Listen for console errors
  const consoleErrors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  
  // Listen for network errors
  const apiErrors: {url: string; status: number; body: string}[] = [];
  page.on('response', response => {
    if (response.status() >= 400) {
      response.text().then(body => {
        apiErrors.push({url: response.url(), status: response.status(), body});
      }).catch(() => {});
    }
  });

  // Login
  await page.goto('https://giapha.go7s.net/login', { waitUntil: 'networkidle' });
  await page.fill('#email-address', 'vietkeynet@gmail.com');
  await page.fill('#password', 'Vkn@181213');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard**', { timeout: 15000 });
  console.log('✅ Logged in');

  // Navigate to system settings
  await page.goto('https://giapha.go7s.net/admin/system-settings', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  
  const pageUrl = page.url();
  console.log('📌 Current URL:', pageUrl);
  
  // Screenshot the page
  await page.screenshot({ path: '/tmp/sys-settings.png', fullPage: true });
  
  // Get page text
  const pageText = await page.textContent('body').catch(() => '');
  console.log('📄 Page text (first 500):', (pageText ?? '').substring(0, 500));
  
  // Look for all buttons and form elements
  const buttons = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('button, input, select, textarea')).map(el => ({
      tag: el.tagName,
      type: (el as HTMLInputElement).type,
      text: el.textContent?.trim().substring(0, 50),
      id: el.id,
      name: (el as HTMLInputElement).name,
      placeholder: (el as HTMLInputElement).placeholder,
      disabled: (el as HTMLButtonElement).disabled,
    }));
  });
  console.log('🖱️ Form elements:', JSON.stringify(buttons, null, 2));

  // Try clicking any "Lưu" / "Save" button
  const saveBtn = page.locator('button:has-text("Lưu"), button:has-text("Save"), button:has-text("保存")').first();
  const saveBtnExists = await saveBtn.count();
  console.log('💾 Save button exists:', saveBtnExists > 0);
  
  if (saveBtnExists > 0) {
    await saveBtn.click();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: '/tmp/sys-settings-after-save.png', fullPage: true });
    console.log('📸 Screenshot after save click');
  }

  console.log('\n🛑 Console errors:', consoleErrors);
  console.log('\n🌐 API errors:', JSON.stringify(apiErrors, null, 2));
});
