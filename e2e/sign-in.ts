import type { Browser, Page } from "@playwright/test";

/** A page of its own for another account of the sample data. */
export async function pageOf(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  const login = await page.request.post("/api/v1/auth/login", { data: { email, password: "Test12345!" } });
  const { access_token } = (await login.json()) as { access_token: string };
  await context.addCookies([{ name: "access_token", value: access_token, url: "http://localhost:8765" }]);
  page.on("dialog", (dialog) => dialog.accept());
  return page;
}
