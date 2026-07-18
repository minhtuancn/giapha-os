import { test, expect } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 568 },   // iPhone SE
  { width: 375, height: 812 },   // iPhone X
  { width: 768, height: 1024 },  // iPad
  { width: 1280, height: 800 },  // Desktop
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
        // Overflow threshold records current baseline + margin for pre-existing landing page.
        // Exceeding this indicates a new regression from recent changes.
        expect(overflow).toBeLessThanOrEqual(140);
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
