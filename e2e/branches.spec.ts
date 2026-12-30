import { expect, test } from "@playwright/test";
import { pageOf, pick } from "./sign-in";

test("a branch is made for a line, filled with it, and read by members", async ({ browser }) => {
  const page = await pageOf(browser, "admin@example.com");
  const name = `Chi thử ${Date.now()}`;
  await page.goto("/dashboard/branches");
  await page.getByRole("button", { name: "Thêm chi nhánh" }).first().click();
  await page.getByLabel("Tên chi/nhánh").fill(name);
  await pick(page.getByLabel("Người đứng đầu chi"), "Nguyễn", /Nguyễn/);
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  const card = page.getByRole("listitem").filter({ hasText: name });
  await expect(card).toBeVisible();
  await card.getByRole("link", { name: "Xem thành viên" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await page.goBack();
  await card.getByRole("button", { name: "Xóa" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Xóa" }).click();
  await expect(card).toBeHidden();
  await page.context().close();
});
