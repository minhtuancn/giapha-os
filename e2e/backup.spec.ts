import { expect, test } from "@playwright/test";
import fs from "fs";
import JSZip from "jszip";

test("a full backup holds the data and the pictures, and can be restored", async ({ page }) => {
  // Only the owner and administrators of a family may take its data out.
  await page.context().clearCookies();
  await page.goto("/login");
  await page.fill('input[name="email"]', "admin@example.com");
  await page.fill('input[name="password"]', "Test12345!");
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/(dashboard|families)/);
  await page.goto("/dashboard/data");
  const token = (await page.context().cookies()).find(({ name }) => name === "access_token")!.value;
  const headers = { Authorization: `Bearer ${token}` };
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  const { persons } = await (await page.request.get("/api/v1/persons?limit=1", { headers })).json();
  const uploaded = await page.request.post(`/api/v1/persons/${persons[0].id}/photos`, {
    headers,
    multipart: { file: { name: "a.png", mimeType: "image/png", buffer: png } },
  });
  expect(uploaded.status()).toBe(201);

  await page.waitForLoadState("networkidle");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Sao lưu đầy đủ, có ảnh" }).click();
  const file = await (await download).path();
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  expect(Object.keys(zip.files).some((name) => name.startsWith("files/photos/") && name.endsWith(".png"))).toBe(true);
  const backup = JSON.parse(await zip.file("backup.json")!.async("text"));
  expect(backup.persons.length).toBeGreaterThan(0);

  // What a file would change is shown before anything is replaced.
  const [gone] = backup.persons.splice(backup.persons.length - 1, 1);
  backup.relationships = backup.relationships.filter((link: { person_a: string; person_b: string }) => ![link.person_a, link.person_b].includes(gone.id));
  await page.locator('input[type="file"]').first().setInputFiles({ name: "less.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  const review = page.getByRole("region", { name: "Kiểm tra trước khi phục hồi" });
  await expect(review).toContainText("Xóa 1 người");
  await expect(review).toContainText(gone.full_name);
  await expect(review.getByLabel("Tải bản sao của dữ liệu hiện tại về máy trước khi phục hồi")).toBeChecked();
  await review.getByRole("button", { name: "Huỷ bỏ" }).click();
  await expect(review).toBeHidden();

  if (process.env.E2E_RESTORE) {
    const { photo } = await uploaded.json();
    fs.rmSync(`public${photo.storage_path}`);
    await page.locator('input[type="file"]').first().setInputFiles({ name: "b.zip", mimeType: "application/zip", buffer: fs.readFileSync(file) });
    const copy = page.waitForEvent("download");
    await review.getByRole("button", { name: "Phục hồi" }).click();
    await copy;
    await expect(page.getByText(/Đã phục hồi \d+ thành viên/)).toBeVisible({ timeout: 30_000 });
    expect(fs.existsSync(`public${photo.storage_path}`)).toBe(true);
  }
});
