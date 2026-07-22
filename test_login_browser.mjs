import pkg from '/home/dev/giapha-os/node_modules/@playwright/test/index.js';
const { chromium } = pkg;

const browser = await chromium.launch({ 
  headless: true, 
  executablePath: '/usr/bin/google-chrome',
  args: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--allow-loopback-in-pepper',
    '--proxy-bypass-list=<-loopback>',
  ]
});
const page = await browser.newPage();

page.on('console', msg => console.log('BROWSER:', msg.type(), '|', msg.text()));
page.on('pageerror', err => console.log('PAGE ERROR:', err.message));

const base = 'http://10.20.10.103:3000';

let loginBody = null;
page.on('response', async response => {
  if (response.url().includes('/api/v1/auth/login')) {
    loginBody = await response.json().catch(() => null);
    console.log('LOGIN API status:', response.status());
    console.log('LOGIN API body:', JSON.stringify(loginBody));
  }
});

console.log('Navigating to login...');
await page.goto(`${base}/login`, { waitUntil: 'domcontentloaded', timeout: 15000 });
console.log('URL after load:', page.url());

await page.fill('input[name="email"]', 'vietkeynet@gmail.com');
await page.fill('input[name="password"]', 'Vkn@181213');

console.log('Submitting login...');
await page.click('button[type="submit"]');

await page.waitForTimeout(5000);
console.log('URL after submit:', page.url());

const token = await page.evaluate(() => localStorage.getItem('giapha_access_token'));
console.log('localStorage token:', token ? 'SET' : 'NOT SET');

const cookies = await page.context().cookies();
const accessCookie = cookies.find(c => c.name === 'access_token');
console.log('Cookie:', accessCookie ? `SET (value: ${accessCookie.value.slice(0,20)}...)` : 'NOT SET');

await browser.close();
console.log('Done');
