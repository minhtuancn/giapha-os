import { test, expect } from "@playwright/test";

const VIEWPORTS = [
  { width: 360, height: 800 },   // compact Android
  { width: 390, height: 844 },   // compact iPhone
  { width: 768, height: 1024 },  // iPad
  { width: 1280, height: 800 },  // desktop
  { width: 1440, height: 1000 }, // wide desktop
] as const;

const PUBLIC_ROUTES = [
  "/",
  "/login",
  "/about",
] as const;

test.describe("Public route viewport regression", () => {
  test.use({ storageState: { cookies: [], origins: [] } }); // No auth

  for (const vp of VIEWPORTS) {
    for (const route of PUBLIC_ROUTES) {
      test(`no overflow at ${vp.width}px on ${route}`, async ({ page }) => {
        await page.setViewportSize(vp);
        await page.goto(route);
        await page.waitForLoadState("networkidle");

        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth - document.documentElement.clientWidth;
        });
        // Strict threshold: landing page overflow was 132px pre-fix, now 0px.
        // Allow small margin for decorative borders/shadows.
        expect(overflow).toBeLessThanOrEqual(10);
      });
    }
  }
});

test.describe("Authenticated viewport regression", () => {
  for (const vp of VIEWPORTS) {
    test(`no overflow at ${vp.width}px on dashboard`, async ({ page }) => {
      await page.setViewportSize(vp);
      await page.goto("/dashboard");
      await page.waitForLoadState("networkidle");

      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth - document.documentElement.clientWidth;
      });
      expect(overflow).toBe(0);
    });
  }
});
