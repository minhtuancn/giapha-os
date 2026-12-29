import { expect, test } from "@playwright/test";
import { pageOf } from "./sign-in";

test("someone without a family is shown how to get one", async ({ browser }) => {
  const page = await pageOf(browser, "super@test.com");
  for (const path of ["members", "stats", "graves", "cemeteries"]) {
    await page.goto(`/dashboard/${path}`);
    await expect(page.getByRole("heading", { level: 1, name: "Bạn chưa thuộc gia phả nào" })).toBeVisible();
  }
  await expect(page.getByRole("link", { name: "Tạo gia phả mới" })).toHaveAttribute("href", "/families/new");
  await page.goto("/dashboard/tuvi");
  await expect(page.getByRole("heading", { level: 1, name: "Lá số Tử vi" })).toBeVisible();
  await page.context().close();
});
