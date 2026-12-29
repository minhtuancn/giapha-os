import { expect, test } from "@playwright/test";

test("a full chart is drawn for a date and hour of birth", async ({ page }) => {
  await page.goto("/dashboard/tuvi");
  const main = page.getByRole("main");
  await main.getByLabel("Ngày", { exact: true }).fill("15");
  await main.getByLabel("Tháng", { exact: true }).fill("6");
  await main.getByLabel("Năm", { exact: true }).fill("1990");
  await main.getByLabel("Giờ sinh").selectOption("4");
  await expect(main.getByText("Kim Tứ Cục", { exact: false }).first()).toBeVisible();
  await expect(main.getByText("Canh Ngọ").first()).toBeVisible();
});

test("two ages are compared and a direction is judged by the year alone", async ({ page }) => {
  await page.goto("/dashboard/tuvi/compare");
  const main = page.getByRole("main");
  const years = main.getByLabel("Năm sinh âm lịch");
  await years.nth(0).fill("1990");
  await years.nth(1).fill("1994");
  await expect(main.getByText(/\d\/8 điểm/)).toBeVisible();

  await page.goto("/dashboard/fengshui?degree=165");
  await main.getByLabel("Năm sinh âm lịch").fill("1990");
  await expect(main.getByText("Khảm").first()).toBeVisible();
});
