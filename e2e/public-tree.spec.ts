import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 375, height: 740 } });

test("a visitor opens the tree of a public family without an account", async ({ page }) => {
  const failed: string[] = [];
  page.on("response", (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`));

  await page.goto("/gia-pha-cong-khai");
  await page.getByRole("link", { name: /Họ Công Khai/ }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Họ Công Khai" })).toBeVisible();
  await expect(page.locator("[data-person-id]")).toHaveCount(2);

  // Deceased people by name; living people masked, also in the page source
  await expect(page.locator("[data-person-id]").getByText("Trần Thủy Tổ")).toBeVisible();
  const source = await (await page.request.get("/gia-pha-cong-khai/cong-khai")).text();
  expect(source).toContain("Trần Văn K***h");
  expect(source).not.toContain("Khánh");
  expect(source).not.toContain("SECRETC");

  await page.locator("[data-person-id]").getByText("Trần Thủy Tổ").click();
  await expect(page.getByRole("status").getByText("1900-1970")).toBeVisible();
  expect(failed).toEqual([]);
});

test("a shared link shows the tree, with living people masked", async ({ page }) => {
  await page.goto("/public/e2e-share-link/tree");
  const founder = page.getByRole("region", { name: "Cây của Trần Thủy Tổ" }).getByText("Trần Thủy Tổ");
  await expect(founder).toBeInViewport();
  await expect(page.getByText(/SECRETC|Khánh/)).toHaveCount(0);
});

test("a family that is not public has no page", async ({ page }) => {
  await page.goto("/gia-pha-cong-khai/bi-mat");
  await expect(page.getByText("404")).toBeVisible();
  await expect(page.getByText(/SECRETB/)).toHaveCount(0);
});
