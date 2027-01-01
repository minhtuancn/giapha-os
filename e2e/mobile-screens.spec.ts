import { expect, type Page, test } from "@playwright/test";
import { pageOf } from "./sign-in";

// On a phone, every page fits the screen, and what opens over it stays on the screen.
// A picture of each page goes to e2e-screens/, which CI keeps, to look over by eye.

const PHONE = { width: 390, height: 844 };
const ROUTES = [
  "/dashboard",
  "/dashboard/feed",
  "/dashboard/members",
  "/dashboard/tree",
  "/dashboard/events",
  "/dashboard/graves",
  "/dashboard/stats",
  "/dashboard/tuvi",
  "/dashboard/fengshui",
  "/dashboard/calendar",
  "/dashboard/kinship",
  "/dashboard/gallery",
  "/dashboard/notifications",
  "/dashboard/account",
  "/dashboard/preferences",
];
const ADMIN_ROUTES = ["/dashboard/settings/invitations", "/dashboard/branches", "/dashboard/users", "/dashboard/data"];

const shot = async (page: Page, name: string) => {
  const file = name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home";
  await page.screenshot({ path: `e2e-screens/${file}.png`, fullPage: true });
  // A small one of the first screen, for the log.
  await page.screenshot({ path: `e2e-screens/small/${file}.jpg`, type: "jpeg", quality: 40 });
};

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Whether a box lies on the screen, a pixel of shadow aside. */
async function onScreen(page: Page, selector: string) {
  const box = await page.locator(selector).first().boundingBox();
  expect(box, selector).not.toBeNull();
  const width = page.viewportSize()!.width;
  expect(box!.x, `${selector} starts off the left edge`).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width, `${selector} runs off the right edge`).toBeLessThanOrEqual(width + 1);
}

test.describe("on a phone", () => {
  test.use({ viewport: PHONE });

  for (const route of ROUTES) {
    test(`${route} fits the screen`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      await shot(page, route);
      expect(await sideways(page)).toBeLessThanOrEqual(1);
    });
  }

  test("an admin's pages fit the screen", async ({ browser }) => {
    const page = await pageOf(browser, "admin@example.com");
    await page.setViewportSize(PHONE);
    for (const route of ADMIN_ROUTES) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      await shot(page, route);
      expect(await sideways(page), route).toBeLessThanOrEqual(1);
    }
    await page.context().close();
  });

  test("the tree's display panel opens on the screen", async ({ page }) => {
    await page.goto("/dashboard/tree");
    await page.getByRole("button", { name: /^Hiển thị/ }).first().click();
    const panel = page.locator('[aria-expanded="true"] + div').first();
    await expect(panel).toBeVisible();
    await shot(page, "tree-display-panel");
    await onScreen(page, '[aria-expanded="true"] + div');
  });

  test("the account menu and the assistant open on the screen", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Tài khoản" }).first().click();
    await shot(page, "account-menu");
    await page.keyboard.press("Escape");
    const assistant = page.getByRole("button", { name: /trợ lý gia phả/i }).first();
    if (await assistant.count()) {
      await assistant.click();
      await shot(page, "assistant");
      await onScreen(page, '[role="dialog"]');
    }
    expect(await sideways(page)).toBeLessThanOrEqual(1);
  });
});
