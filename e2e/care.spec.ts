import { expect, test } from "@playwright/test";
import { pick } from "./sign-in";

const stamp = Date.now().toString(36);

test("work at a grave is given by link, reported with a photo, confirmed and paid", async ({ page, browser }) => {
  const worker = `Bác Tư ${stamp}`;
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/dashboard/graves/care");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Thêm người chăm sóc" }).click();
  await page.getByLabel("Họ tên").fill(worker);
  await page.getByLabel("Điện thoại").fill("0912 345 678");
  await pick(page.getByRole("combobox", { name: "Ngân hàng" }), "vietcom", "Vietcombank");
  await page.getByLabel("Số tài khoản").fill("0123456789");
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.getByRole("button", { name: `Sửa ${worker}` })).toBeVisible();

  await page.getByRole("button", { name: "Giao việc mới" }).click();
  await pick(page.getByRole("combobox", { name: "Ngôi mộ" }), "Cụ Kỵ", /Nguyễn Cụ Kỵ/);
  await pick(page.getByRole("combobox", { name: "Người nhận việc" }), stamp, new RegExp(stamp));
  await page.getByLabel("Dặn thêm").fill(`Thay hoa vàng ${stamp}`);
  await page.getByLabel("Tiền công (đồng)").fill("250000");
  await page.getByRole("button", { name: "Giao việc", exact: true }).click();
  const job = page.getByRole("listitem").filter({ hasText: `Thay hoa vàng ${stamp}` });
  await expect(job).toContainText("Chờ nhận việc");

  // The browser of the tests has no menu to share with: the link is copied.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => void ((window as unknown as { copied: string }).copied = text) }, configurable: true });
  });
  await job.getByRole("button", { name: "Gửi link" }).click();
  await expect(job.getByRole("button", { name: "Đã chép link" })).toBeVisible();
  const link = await page.evaluate(() => (window as unknown as { copied: string }).copied);
  expect(link).toMatch(/\/cham-soc-mo\/[\w-]{32}$/);

  const context = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: { width: 375, height: 700 } });
  const desk = await context.newPage();
  await desk.goto(link);
  await desk.waitForLoadState("networkidle");
  await expect(desk.getByRole("heading", { level: 1 })).toContainText("Nguyễn Cụ Kỵ");
  await expect(desk.getByText("0123456789")).toHaveCount(0);
  await desk.getByRole("button", { name: "Nhận việc", exact: true }).click();
  await expect(desk.getByText("Bạn đã nhận việc.")).toBeVisible();
  await desk.locator("input[type=file]").setInputFiles("public/giapha-tree.png");
  await desk.getByLabel("Lời nhắn cho gia đình").fill("Mộ đã sạch");
  await desk.getByRole("button", { name: "Gửi báo cáo" }).click();
  await expect(desk.getByText("Đã gửi ảnh cho gia đình.")).toBeVisible();

  await page.reload({ waitUntil: "networkidle" });
  await expect(job).toContainText("Mộ đã sạch");
  const photo = job.getByRole("img", { name: "Ảnh 1" });
  await photo.scrollIntoViewIfNeeded();
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await job.getByRole("button", { name: "Trả tiền bằng mã QR" }).click();
  await expect(job.getByRole("img", { name: /Mã VietQR/ })).toBeVisible();
  await expect(job).toContainText("Cham mo Nguyen Cu Ky");
  await job.getByRole("button", { name: "Đã trả tiền" }).click();
  await expect(job).toContainText(/Đã trả 250\.000\s₫/);
  await job.getByRole("button", { name: "Xác nhận đã xong" }).click();
  await expect(job).toContainText("Đã xong");
  await desk.reload({ waitUntil: "networkidle" });
  await expect(desk.getByText("Gia đình đã xác nhận xong.").filter({ visible: true })).toBeVisible();
  expect((await context.request.post(`/api/v1/care/${link.split("/").pop()}`, { multipart: { step: "accept" } })).status()).toBe(404);
  await context.close();
});

test("a link nobody was given opens nothing", async ({ page }) => {
  await page.goto(`/cham-soc-mo/${"a".repeat(32)}`);
  await expect(page.getByText(/không tìm thấy|không tồn tại/i).first()).toBeVisible();
  await expect(page.getByText("Việc cần làm")).toHaveCount(0);
});
