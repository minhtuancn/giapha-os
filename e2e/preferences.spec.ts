import { expect, test } from "@playwright/test";
import { pageOf } from "./sign-in";

test("how the app looks follows the choices of its reader", async ({ browser }) => {
  // Another account, so that no other test sees these choices.
  const page = await pageOf(browser, "admin@example.com");
  await page.goto("/dashboard/preferences");
  const pick = (name: string | RegExp) => page.locator("label").filter({ has: page.getByRole("radio", { name, exact: true }) }).click();

  await pick("2026-09-02");
  await pick("Rất to");
  await pick("Tối");
  await page.goto("/dashboard/events");
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(await page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize))).toBeGreaterThan(17);
  await page.goto("/dashboard/preferences");
  await expect(page.getByRole("radio", { name: "2026-09-02" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Rất to" })).toBeChecked();
  // Nothing runs out of a phone at the largest letters.
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  await pick("English");
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Tùy chọn cá nhân");
  await page.context().close();
});

test("the dashboard says what the records lack", async ({ page }) => {
  const token = (await page.context().cookies()).find(({ name }) => name === "access_token")!.value;
  const added = await page.request.post("/api/v1/persons", { headers: { Authorization: `Bearer ${token}` }, data: { full_name: `Người Thiếu Năm ${Date.now().toString(36)}`, gender: "male" } });
  expect(added.status()).toBe(201);
  await page.goto("/dashboard");
  await page.getByRole("link", { name: /Chưa có năm sinh/ }).click();
  await expect(page).toHaveURL(/filter=no_birth_year/);
  await expect(page.getByRole("combobox").filter({ hasText: "Chưa có năm sinh" })).toHaveValue("no_birth_year");
});
