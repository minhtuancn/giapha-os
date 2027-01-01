import { test, expect } from "@playwright/test";

test.describe("Smoke Tests", () => {
  test.use({ storageState: { cookies: [], origins: [] } }); // No auth

  test("homepage loads and shows title", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Gia/i);
  });

  test("login page loads", async ({ page }) => {
    await page.goto("/login");
    // While the page streams in, React keeps a hidden copy of the form.
    await expect(page.locator("input[type='email'], input[name='email']").filter({ visible: true })).toBeVisible();
  });

  test("home and about pages have a heading, and unknown pages answer 404", async ({ page }) => {
    for (const path of ["/", "/about"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
    expect((await page.goto("/about/khong-co"))?.status()).toBe(404);
  });

  test("the app can be installed", async ({ request }) => {
    const manifest = await (await request.get("/manifest.webmanifest")).json();
    expect(manifest).toMatchObject({ name: "Gia Tộc Số", display: "standalone" });
    for (const { src } of manifest.icons) expect((await request.get(src)).status(), src).toBe(200);
  });

  test("without a connection the app says so, and keeps no private page", async ({ page, context }) => {
    await page.goto("/about");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise((resolve) => navigator.serviceWorker.addEventListener("controllerchange", resolve));
      }
    });
    const stored = await page.evaluate(async () => {
      const urls = await Promise.all(
        (await caches.keys()).map(async (name) => (await (await caches.open(name)).keys()).map(({ url }) => new URL(url).pathname)),
      );
      return urls.flat();
    });
    expect(stored).toContain("/offline");
    expect(stored.filter((path) => path.startsWith("/dashboard"))).toEqual([]);

    await context.setOffline(true);
    await page.goto("/dashboard/graves");
    await expect(page.getByRole("heading", { name: "Bạn đang ngoại tuyến" })).toBeVisible();
    // Styled, although nothing can be downloaded.
    await expect(page.getByRole("button", { name: /thử lại/i })).toHaveCSS("cursor", "pointer");
    expect(await page.evaluate(() => document.styleSheets.length)).toBeGreaterThan(0);
  });

  test("setup page loads", async ({ page }) => {
    await page.goto("/setup");
    await expect(page).toHaveTitle(/Gia/i);
  });

  test("dashboard redirects to login when not authenticated", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL("**/login**");
    expect(page.url()).toContain("/login");
  });

  test("API returns 401 without auth", async ({ request }) => {
    const response = await request.post("/api/v1/persons", {
      data: { full_name: "Test" },
    });
    expect(response.status()).toBe(401);
  });
});
