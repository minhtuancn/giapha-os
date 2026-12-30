import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { pageOf } from "./sign-in";

// A cemetery everyone shares: sent in by one, approved by another, read by all.

test("a contributed cemetery and grave appear for everyone once approved", async ({ browser }) => {
  test.slow();
  const name = `Nghĩa trang Đồng Mơ ${Date.now().toString(36)}`;
  const editor = await pageOf(browser, "test@test.com");
  await editor.goto("/nghia-trang");
  await editor.getByRole("button", { name: "Gửi nghĩa trang mới" }).click();
  const form = editor.getByRole("form", { name: "Gửi nghĩa trang mới" });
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
  // Emptied once it is saved; until then the words are only in the field.
  await expect(admin.getByRole("textbox", { name: "Viết tin cho mọi người" })).toHaveValue("");
  await expect(admin.getByText("Chủ nhật này dọn cỏ.", { exact: true })).toBeVisible();

  const guest = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  await guest.goto(admin.url());
  await expect(guest.getByRole("main").getByText("Phạm Thị Ngoài Họ")).toBeVisible();
  await expect(guest.getByRole("main").getByText("Chủ nhật này dọn cỏ.")).toBeVisible();
  await expect(guest.getByRole("button", { name: "Thêm mộ" })).toHaveCount(0);
});

test("a drawing with a path and a gate is reviewed on a map, then seen by all", async ({ browser }) => {
  test.slow();
  const name = `Nghĩa trang Gò Vẽ ${Date.now().toString(36)}`;
  const admin = await pageOf(browser, "admin@example.com");
  await admin.goto("/nghia-trang");
  await admin.getByRole("button", { name: "Gửi nghĩa trang mới" }).click();
  const form = admin.getByRole("form", { name: "Gửi nghĩa trang mới" });
  await form.getByLabel("Tên nghĩa trang").fill(name);
  await form.getByLabel("Link bản đồ hoặc tọa độ").fill("20.2345, 106.4321");
  await form.getByRole("button", { name: "Lấy vị trí" }).click();
  await form.getByRole("button", { name: "Gửi", exact: true }).click();
  await expect(form.getByRole("status").filter({ hasText: "Đã lưu." })).toBeVisible();

  const editor = await pageOf(browser, "test@test.com");
  await editor.goto("/nghia-trang");
  await editor.getByRole("link", { name }).click();
  await editor.getByRole("button", { name: "Vẽ trên bản đồ" }).click();
  const drawing = editor.getByRole("region", { name: "Vẽ nghĩa trang trên bản đồ" });
  const map = drawing.locator(".leaflet-container");
  await expect(map).toBeVisible();
  const tap = async (x: number, y: number) => {
    const { width, height } = (await map.boundingBox())!;
    // Leaflet takes two quick clicks for a double click.
    await map.click({ position: { x: width / 2 + x, y: height / 2 + y } });
    await editor.waitForTimeout(350);
  };
  await drawing.getByRole("button", { name: "Ranh giới" }).click();
  for (const [x, y] of [[-110, -90], [110, -90], [110, 90], [-110, 90]]) await tap(x, y);
  await expect(drawing.getByRole("status")).toContainText("m²");
  await drawing.getByRole("button", { name: "Xong hình này" }).click();
  await drawing.getByRole("button", { name: "Đường đi" }).click();
  await tap(0, 80);
  await tap(0, -60);
  await drawing.getByRole("button", { name: "Xong hình này" }).click();
  await drawing.getByRole("textbox", { name: "Tên gọi" }).fill("Lối chính");
  await drawing.getByRole("button", { name: "Cổng", exact: true }).click();
  await tap(40, 40);
  await expect(drawing.getByRole("spinbutton", { name: /Chiều rộng/ })).toHaveValue("4");
  await drawing.getByRole("button", { name: "Hoàn tác" }).click();
  await expect(drawing.getByRole("list", { name: "Những gì đã vẽ" }).getByRole("listitem")).toHaveText(["Ranh giới", "Lối chính"]);
  await drawing.getByRole("button", { name: "Lưu bản vẽ" }).click();
  await expect(editor.getByRole("status").filter({ hasText: /^Đã gửi/ })).toBeVisible();

  await admin.goto("/dashboard/cemetery-review");
  const entry = admin.getByRole("listitem").filter({ hasText: name }).filter({ hasText: "Vẽ trên bản đồ" });
  await expect(entry.getByText("Thêm: Lối chính")).toBeVisible();
  await expect(entry.locator(".leaflet-container path")).not.toHaveCount(0);
  await entry.getByRole("button", { name: "Duyệt", exact: true }).click();
  await expect(entry.getByRole("button", { name: "Duyệt", exact: true })).toHaveCount(0);

  const guest = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  await guest.goto(editor.url());
  await expect(guest.locator(".leaflet-tooltip", { hasText: "Lối chính" })).toBeVisible();
  await expect(guest.getByRole("button", { name: "Vẽ trên bản đồ" })).toHaveCount(0);

  // The same drawing, built in 3D for anyone.
  const failures: string[] = [];
  guest.on("pageerror", (error) => failures.push(error.message));
  await guest.getByRole("button", { name: "Xem 3D", exact: true }).click();
  const scene = guest.locator("canvas");
  await expect(scene).toBeVisible();
  await expect(guest.locator(".leaflet-container")).toHaveCount(0);
  await guest.getByRole("button", { name: "Đi bộ thăm mộ" }).click();
  await expect(guest.getByRole("button", { name: "Đi tới" })).toBeVisible();
  await guest.getByRole("button", { name: "Dừng đi bộ" }).click();
  await guest.getByRole("button", { name: "Kiểu xem" }).click();
  await guest.getByRole("button", { name: "Từ trên cao" }).click();
  await expect(guest.getByText("Lối chính")).toBeVisible();
  await guest.getByRole("button", { name: "Bản đồ", exact: true }).click();
  await expect(guest.locator(".leaflet-container")).toBeVisible();
  expect(failures).toEqual([]);
});

test("a family chooses a shared cemetery and its area is linked to it", async ({ browser }) => {
  const admin = await pageOf(browser, "admin@example.com");
  const name = `Nghĩa trang Bến Đá ${Date.now().toString(36)}`;
  await admin.goto("/dashboard/cemeteries");
  await admin.getByRole("button", { name: "Gửi nghĩa trang mới" }).click();
  const form = admin.getByRole("form", { name: "Gửi nghĩa trang mới" });
  await form.getByLabel("Tên nghĩa trang").fill(name);
  await form.getByRole("button", { name: "Gửi", exact: true }).click();
  await expect(form.getByRole("status").filter({ hasText: "Đã lưu." })).toBeVisible();
  await admin.getByRole("listitem").filter({ hasText: name }).getByRole("button", { name: "Chọn cho dòng họ" }).click();
  await admin.waitForURL(/\/dashboard\/cemeteries\/[0-9a-f-]{36}/);
  await expect(admin.getByText(`Khu này nằm trong ${name}`)).toBeVisible();
  await admin.getByRole("link", { name: "Mở trang chung" }).click();
  await expect(admin.getByRole("heading", { name })).toBeVisible();
});

test("a photo says where it was taken, is approved, and is then seen by all", async ({ browser }) => {
  test.slow();
  const name = `Nghĩa trang Có Ảnh ${Date.now().toString(36)}`;
  const admin = await pageOf(browser, "admin@example.com");
  await admin.goto("/nghia-trang");
  await admin.getByRole("button", { name: "Gửi nghĩa trang mới" }).click();
  const form = admin.getByRole("form", { name: "Gửi nghĩa trang mới" });
  await form.getByLabel("Tên nghĩa trang").fill(name);
  await form.getByLabel("Link bản đồ hoặc tọa độ").fill("20.2084, 106.1849");
  await form.getByRole("button", { name: "Lấy vị trí" }).click();
  await form.getByRole("button", { name: "Gửi", exact: true }).click();
  await expect(form.getByRole("status").filter({ hasText: "Đã lưu." })).toBeVisible();
  await admin.goto("/nghia-trang");
  await admin.getByRole("link", { name }).click();
  await expect(admin.getByRole("heading", { level: 1, name })).toBeVisible();
  const address = admin.url();

  const picture = sharp({ create: { width: 900, height: 600, channels: 3, background: "#4d7c5f" } }).jpeg();
  const photo = await picture
    .withExif({ IFD2: { DateTimeOriginal: "2026:04:05 08:30:00" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "20/1 12/1 3042/100", GPSLongitudeRef: "E", GPSLongitude: "106/1 11/1 600/100" } })
    .toBuffer();
  const editor = await pageOf(browser, "test@test.com");
  await editor.goto(address);
  await editor.getByRole("button", { name: "Thêm ảnh" }).click();
  const send = editor.getByRole("form", { name: "Thêm ảnh" });
  await send.getByLabel("Chọn ảnh").setInputFiles({ name: "cong.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(send.getByText("Chụp ngày 05/04/2026")).toBeVisible();
  await expect(send.getByText(/Đã lấy vị trí ghi trong ảnh/)).toBeVisible();
  await expect(send.getByRole("checkbox", { name: /Đây là ảnh 360/ })).not.toBeChecked();
  await send.getByLabel("Lời ghi cho ảnh").fill("Cổng chính buổi sáng");
  await send.getByRole("button", { name: "Gửi", exact: true }).click();
  await expect(send.getByRole("status").filter({ hasText: /^Đã gửi/ })).toBeVisible();

  const guest = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  await guest.goto(address);
  await expect(guest.getByRole("button", { name: /Mở ảnh/ })).toHaveCount(0);

  await admin.goto("/dashboard/cemetery-review");
  const entry = admin.getByRole("listitem").filter({ hasText: "Cổng chính buổi sáng" }).filter({ hasText: name });
  await expect(entry.getByRole("img", { name: "Cổng chính buổi sáng" })).toBeVisible();
  await entry.getByRole("button", { name: "Duyệt" }).click();
  await expect(entry.getByRole("button", { name: "Duyệt" })).toHaveCount(0);

  await guest.reload({ waitUntil: "networkidle" });
  await guest.getByRole("button", { name: "Mở ảnh: Cổng chính buổi sáng" }).click();
  const viewer = guest.getByRole("dialog", { name: "Cổng chính buổi sáng" });
  const shown = viewer.getByRole("img", { name: "Cổng chính buổi sáng" });
  await expect(shown).toBeVisible();
  await expect(viewer.getByRole("link", { name: "Chỉ đường" })).toHaveAttribute("href", /20\.20845/);
  await expect(viewer.getByRole("button", { name: "Xóa ảnh" })).toHaveCount(0);
  // The file itself no longer says where it was taken.
  const stored = await guest.request.get(new URL((await shown.getAttribute("src"))!, address).href);
  expect(stored.status()).toBe(200);
  expect((await sharp(await stored.body()).metadata()).exif).toBeUndefined();
  await guest.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);

  await editor.goto(address);
  await editor.getByRole("button", { name: "Mở ảnh: Cổng chính buổi sáng" }).click();
  await editor.getByRole("button", { name: "Xóa ảnh" }).click();
  await expect(editor.getByRole("button", { name: /Mở ảnh/ })).toHaveCount(0);
  expect((await guest.request.get(stored.url())).status()).toBe(404);
});
