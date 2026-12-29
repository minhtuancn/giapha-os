import { expect, test } from "@playwright/test";
import { pageOf } from "./sign-in";

// A cemetery everyone shares: sent in by one, approved by another, read by all.

test("a contributed cemetery and grave appear for everyone once approved", async ({ browser }) => {
  test.slow();
  const name = `Nghĩa trang Đồng Mơ ${Date.now().toString(36)}`;
  const editor = await pageOf(browser, "test@test.com");
  await editor.goto("/nghia-trang");
  await editor.getByRole("button", { name: "Gửi nghĩa trang mới" }).click();
  const form = editor.getByRole("form", { name: "Gửi nghĩa trang mới" });
  // Typed while the map still loads, the name could be lost.
  await expect(form.locator(".leaflet-container")).toBeVisible();
  await form.getByLabel("Tên nghĩa trang").fill(name);
  await form.getByLabel("Link bản đồ hoặc tọa độ").fill("20.2345, 106.4321");
  await form.getByRole("button", { name: "Lấy vị trí" }).click();
  await form.getByRole("button", { name: "Gửi", exact: true }).click();
  await expect(form.getByRole("status").filter({ hasText: /^Đã gửi/ })).toBeVisible();
  await editor.goto("/nghia-trang");
  await expect(editor.getByRole("link", { name })).toHaveCount(0);

  const admin = await pageOf(browser, "admin@example.com");
  await admin.goto("/dashboard/cemetery-review");
  const entry = admin.getByRole("listitem").filter({ hasText: name });
  await entry.getByRole("button", { name: "Duyệt" }).click();
  await expect(entry.getByRole("button", { name: "Duyệt" })).toHaveCount(0);

  // Who looks after it adds without waiting.
  await admin.goto("/nghia-trang");
  await admin.getByRole("link", { name }).click();
  await admin.getByRole("button", { name: "Thêm mộ" }).click();
  const grave = admin.getByRole("form", { name: "Thêm mộ" });
  await grave.getByLabel("Họ tên người đã mất").fill("Phạm Thị Ngoài Họ");
  await grave.getByLabel("Năm mất").fill("1988");
  await grave.getByRole("button", { name: "Gửi", exact: true }).click();
  await expect(grave.getByRole("status").filter({ hasText: "Đã lưu." })).toBeVisible();
  await admin.getByRole("textbox", { name: "Viết tin cho mọi người" }).fill("Chủ nhật này dọn cỏ.");
  await admin.getByRole("button", { name: "Đăng", exact: true }).click();
  await expect(admin.getByText("Chủ nhật này dọn cỏ.", { exact: true })).toBeVisible();

  const guest = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  await guest.goto(admin.url());
  await expect(guest.getByRole("main").getByText("Phạm Thị Ngoài Họ")).toBeVisible();
  await expect(guest.getByRole("main").getByText("Chủ nhật này dọn cỏ.")).toBeVisible();
  await expect(guest.getByRole("button", { name: "Thêm mộ" })).toHaveCount(0);
});

test("a family chooses a shared cemetery and its area is linked to it", async ({ browser }) => {
  const admin = await pageOf(browser, "admin@example.com");
  const name = `Nghĩa trang Bến Đá ${Date.now().toString(36)}`;
  await admin.goto("/dashboard/cemeteries");
  await admin.getByRole("button", { name: "Gửi nghĩa trang mới" }).click();
  const form = admin.getByRole("form", { name: "Gửi nghĩa trang mới" });
  // Typed while the map still loads, the name could be lost.
  await expect(form.locator(".leaflet-container")).toBeVisible();
  await form.getByLabel("Tên nghĩa trang").fill(name);
  await form.getByRole("button", { name: "Gửi", exact: true }).click();
  await expect(form.getByRole("status").filter({ hasText: "Đã lưu." })).toBeVisible();
  await admin.getByRole("listitem").filter({ hasText: name }).getByRole("button", { name: "Chọn cho dòng họ" }).click();
  await admin.waitForURL(/\/dashboard\/cemeteries\/[0-9a-f-]{36}/);
  await expect(admin.getByText(`Khu này nằm trong ${name}`)).toBeVisible();
  await admin.getByRole("link", { name: "Mở trang chung" }).click();
  await expect(admin.getByRole("heading", { name })).toBeVisible();
});
