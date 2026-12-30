import { expect, test } from "@playwright/test";
import { pick } from "./sign-in";

const stamp = Date.now().toString(36);

test("a member's origin is found by its old name and kept", async ({ page }) => {
  await page.goto("/dashboard/members/new");
  await page.fill("#field-fullname", `Nguyễn Quê ${stamp}`);

  const origin = page.getByRole("combobox", { name: "Quê quán" });
  await expect(origin).toBeHidden();
  await page.getByRole("button", { name: /Thêm thông tin khác/ }).click();
  await origin.pressSequentially("Xóm 3, Quất Lâm, Nam Định", { delay: 15 });
  const option = page.getByRole("option", { name: /Thị trấn Quất Lâm, Huyện Giao Thủy, Nam Định/ });
  await expect(option).toContainText("Xã Giao Ninh, Tỉnh Ninh Bình");
  await origin.press("ArrowDown");
  await origin.press("Enter");
  await expect(origin).toHaveValue("Xóm 3, Xã Giao Ninh, Tỉnh Ninh Bình");
  await expect(option).toBeHidden();

  await page.locator('#member-form button[type="submit"]').first().click();
  await page.waitForURL(/\/dashboard\/members\/[0-9a-f-]{36}/);
  await expect(page.getByText("Xóm 3, Xã Giao Ninh, Tỉnh Ninh Bình").first()).toBeVisible();

  await page.goto(`${new URL(page.url()).pathname}/edit`);
  await expect(page.getByRole("combobox", { name: "Quê quán" })).toHaveValue("Xóm 3, Xã Giao Ninh, Tỉnh Ninh Bình");
});

test("a name typed while the page still loads is not lost", async ({ page }) => {
  await page.route("**/_next/static/chunks/**", async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });
  await page.goto("/dashboard/members/new", { waitUntil: "commit" });
  await page.fill("#field-fullname", "Nguyễn Sớm");
  await page.waitForLoadState("networkidle");
  const more = page.getByRole("button", { name: /Thêm thông tin khác/ });
  await more.click();
  await expect(more).toBeHidden();
  await expect(page.locator("#field-fullname")).toHaveValue("Nguyễn Sớm");
});

test("a cemetery's address is chosen from the lists on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/dashboard/cemeteries");
  await page.getByRole("button", { name: "Thêm nghĩa trang" }).first().click();
  const address = page.getByRole("combobox", { name: "Địa chỉ" });
  await address.fill("Thôn Đông");
  await page.getByRole("button", { name: "Chọn từ danh sách tỉnh, xã" }).click();
  await pick(page.getByRole("combobox", { name: "Tỉnh, thành phố" }), "dong nai", "Thành phố Đồng Nai");
  await pick(page.getByRole("combobox", { name: "Xã, phường, đặc khu" }), "long thanh", "Phường Long Thành");
  await expect(address).toHaveValue("Thôn Đông, Phường Long Thành, Thành phố Đồng Nai");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("a long list of people is searched without accents, also above a phone's keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/dashboard/preferences");
  // A click before the scripts have arrived opens nothing.
  await page.waitForLoadState("networkidle");
  const field = page.getByRole("combobox", { name: "Người gốc mặc định" });
  await field.click();
  const list = page.getByRole("dialog");
  const search = list.getByRole("combobox");
  await expect(search).toBeFocused();
  const box = (await search.boundingBox())!;
  expect(box.y + box.height).toBeLessThan(200);
  await search.fill("nguyen");
  await expect(list.getByRole("option").first()).toContainText("Nguyễn");
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(field).toBeFocused();
});
