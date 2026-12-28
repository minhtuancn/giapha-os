import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test.describe("printing the genealogy", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/dashboard/publish");
    await expect(page.getByTestId("publication-size")).toBeVisible();
  });

  test("shows the pages before they are saved as a PDF", async ({ page }) => {
    const sheet = page.locator("canvas[role=img]");
    await expect(sheet).toHaveAttribute("aria-label", /1\/\d+/);
    await page.getByRole("button", { name: /Trang sau/ }).click();
    await expect(sheet).toHaveAttribute("aria-label", /2\/\d+/);
    // Something is drawn on it.
    expect(await sheet.evaluate((canvas: HTMLCanvasElement) => new Set(canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data).size)).toBeGreaterThan(10);

    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Tải PDF" }).click()]);
    expect(download.suggestedFilename()).toMatch(/\.pdf$/);
    expect(readFileSync(await download.path()).subarray(0, 5).toString()).toBe("%PDF-");

    await page.getByRole("tab", { name: "Xem tệp PDF" }).click();
    await expect(page.getByRole("link", { name: /Mở PDF/ })).toHaveAttribute("href", /^blob:/);
  });

  test("makes a phone book and a tree in one picture", async ({ page }) => {
    const format = page.getByRole("combobox", { name: /Khổ và kiểu/ });
    await format.selectOption("phone");
    await expect(page.getByTestId("publication-size")).toContainText("9 × 16 cm");
    await page.getByRole("radio", { name: /Sơ đồ cây/ }).check({ force: true });
    await expect(page.getByTestId("publication-size")).toContainText("1 trang");
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Tải ảnh" }).click()]);
    expect(download.suggestedFilename()).toMatch(/\.png$/);
  });
});
