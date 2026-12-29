import { type Browser, expect, type Locator, type Page } from "@playwright/test";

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

/** Chooses in a list with a search field, by typing. */
export async function pick(field: Locator, typed: string, option: string | RegExp = typed) {
  await field.click();
  const list = field.page().getByRole("dialog").filter({ has: field.page().getByRole("listbox") });
  const search = list.getByRole("combobox");
  // Short lists have nothing to search in.
  if (await search.count()) await search.fill(typed);
  await list.getByRole("option", { name: option }).first().click();
  await expect(list).toBeHidden();
}
