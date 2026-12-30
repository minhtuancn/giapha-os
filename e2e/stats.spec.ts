import { expect, test } from "@playwright/test";

test("the numbers of a family can be read as charts and as tables", async ({ page }) => {
  await page.goto("/dashboard/stats");
  const chart = page.getByRole("region", { name: "Phân bố theo thế hệ" });
  await expect(chart).toBeVisible();
  await chart.getByRole("button", { name: "Xem bảng số" }).click();
  await expect(chart.getByRole("table")).toBeVisible();
  await chart.getByRole("button", { name: "Xem biểu đồ" }).click();
  await expect(chart.getByRole("table")).toBeHidden();
});
