import { expect, test } from "@playwright/test";
import { pageOf } from "./sign-in";

// Family details, profiles and graves lead to each other.

const FATHER = "10000000-0000-0000-0000-000000000001";

test("an admin finds and changes the name of the family from the menu", async ({ browser }) => {
  const page = await pageOf(browser, "admin@example.com");
  await page.goto("/dashboard/families");
  await expect(page.getByRole("main").getByRole("link", { name: "Thêm gia phả" }).first()).toHaveAttribute("href", "/families/new");
  await page.getByRole("navigation", { name: "Quản lý gia phả" }).getByRole("link", { name: "Sửa thông tin gia phả" }).click();
  const form = page.getByRole("form", { name: "Sửa thông tin gia phả" });
  const name = form.getByLabel("Tên dòng họ");
  const before = await name.inputValue();
  for (const value of [`${before} (thử)`, before]) {
    await name.fill(value);
    await form.getByRole("button", { name: "Lưu" }).click();
    await expect(form.getByRole("status")).toHaveText("Đã lưu.");
    await page.reload({ waitUntil: "networkidle" });
    await expect(name).toHaveValue(value);
  }
});

test("a reader cannot change it", async ({ browser }) => {
  const page = await pageOf(browser, "test@test.com");
  await page.goto("/dashboard/families/edit");
  await expect(page).toHaveURL(/\/dashboard\/families$/);
  await expect(page.getByRole("link", { name: "Sửa thông tin" })).toHaveCount(0);
});

test("a profile shows the grave, on its page and in the window over a list", async ({ browser }) => {
  const page = await pageOf(browser, "admin@example.com");
  const resting = page.getByRole("region", { name: "Nơi an nghỉ" });

  await page.goto(`/dashboard/members?memberModalId=${FATHER}`);
  await expect(resting.getByRole("link", { name: "Hồ sơ mộ" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Thêm thông tin mộ" })).toHaveCount(0);

  await page.goto(`/dashboard/members/${FATHER}`);
  await resting.getByRole("link", { name: "Hồ sơ mộ" }).click();
  await expect(page).toHaveURL(/\/dashboard\/graves\/[0-9a-f-]{36}$/);
  const main = page.getByRole("main");
  await expect(main.getByText("Ngày mất", { exact: true }).first()).toBeVisible();
  await page.getByRole("heading", { level: 1 }).getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/members/${FATHER}$`));
});
