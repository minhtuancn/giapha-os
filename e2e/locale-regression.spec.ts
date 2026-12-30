import { test, expect } from "@playwright/test";

test.describe("Locale regression", () => {
  test.use({ storageState: { cookies: [], origins: [] } }); // No auth

  test("default locale is Vietnamese", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // The language button should show "Tiếng Việt"
    await expect(page.getByRole("button", { name: /ngôn ngữ/i })).toContainText("Tiếng Việt");
  });

  test("cookie change to English persists after reload", async ({ page }) => {
    await page.context().addCookies([
      { name: "NEXT_LOCALE", value: "en", url: "http://localhost:8765" },
    ]);
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await expect(page.getByRole("button", { name: /language/i })).toContainText("English");
    // Reload and verify persistence
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("button", { name: /language/i })).toContainText("English");
  });

  test("cookie change to Chinese persists after reload", async ({ page }) => {
    await page.context().addCookies([
      { name: "NEXT_LOCALE", value: "zh", url: "http://localhost:8765" },
    ]);
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await expect(page.getByRole("button", { name: /语言/i })).toContainText("漢字");
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("button", { name: /语言/i })).toContainText("漢字");
  });

  test("invalid cookie falls back to Vietnamese", async ({ page }) => {
    await page.context().addCookies([
      { name: "NEXT_LOCALE", value: "fr", url: "http://localhost:8765" },
    ]);
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await expect(page.getByRole("button", { name: /ngôn ngữ/i })).toContainText("Tiếng Việt");
  });

  test("html lang attribute matches locale", async ({ page }) => {
    await page.context().addCookies([
      { name: "NEXT_LOCALE", value: "en", url: "http://localhost:8765" },
    ]);
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const lang = await page.evaluate(() => document.documentElement.lang);
    expect(lang).toBe("en");

    // Switch to zh
    await page.context().addCookies([
      { name: "NEXT_LOCALE", value: "zh", url: "http://localhost:8765" },
    ]);
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const langZh = await page.evaluate(() => document.documentElement.lang);
    expect(langZh).toBe("zh");
  });
});
