import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { pageOf } from "./sign-in";

test("photos go into the gallery, open and can be deleted", async ({ browser }) => {
  const page = await pageOf(browser, "admin@example.com");
  const title = `Họp họ ${Date.now().toString(36)}`;
  await page.goto("/dashboard/gallery");
  await page.getByRole("button", { name: "Tải ảnh lên" }).click();
  const dialog = page.getByRole("dialog", { name: "Tải ảnh lên" });
  const picture = await sharp({ create: { width: 640, height: 480, channels: 3, background: "#0d9488" } }).jpeg().toBuffer();
  await dialog.locator("input[type=file]").setInputFiles([
    { name: "hop-ho.jpg", mimeType: "image/jpeg", buffer: picture },
    { name: "hong.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<html>no picture</html>") },
  ]);
  await dialog.getByLabel("Tiêu đề (không bắt buộc)").fill(title);
  await dialog.getByRole("button", { name: "Tải lên" }).click();

  // What arrived is not sent again; the broken one is named.
  await expect(dialog.getByRole("alert")).toContainText("hong.jpg");
  await expect(dialog.getByText("Đã chọn 1 ảnh")).toBeVisible();
  await dialog.getByRole("button", { name: "Hủy" }).click();

  const photo = page.getByRole("img", { name: title });
  await expect(photo).toHaveCount(1);
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(640);
  await photo.click();
  await expect(page.getByRole("dialog", { name: title })).toBeVisible();
  await page.keyboard.press("Escape");

  await photo.hover();
  await page.getByRole("button", { name: "Xóa", exact: true }).first().click();
  await expect(photo).toHaveCount(0);
  await page.context().close();
});
