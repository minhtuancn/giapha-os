import { test, expect } from "@playwright/test";

test.describe("Smoke Tests", () => {
  test.use({ storageState: { cookies: [], origins: [] } }); // No auth

  test("homepage loads and shows title", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Gia/i);
  });

  test("login page loads", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator("input[type='email'], input[name='email']")).toBeVisible();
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
