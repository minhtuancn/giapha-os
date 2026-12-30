import { expect, test, type Page } from "@playwright/test";

// Signed in through auth.setup.ts as an editor of the sample family.

const PAGES: Record<string, string> = {
  "/dashboard": "Trang cá nhân",
  "/dashboard/ai-relationship": "Gợi ý quan hệ AI",
  "/dashboard/announcements": "Thông báo công khai",
  "/dashboard/branches": "Chi nhánh",
  "/dashboard/calendar": "Chọn ngày tốt",
  "/dashboard/cemetery-map": "Bản đồ mộ phần",
  "/dashboard/account": "Tài khoản của tôi",
  "/dashboard/proposals": "Đề xuất sửa",
  "/dashboard/couples": "Cặp đôi",
  "/dashboard/events": "Sự kiện gia phả",
  "/dashboard/families": "Gia phả của tôi",
  "/dashboard/family-events": "Sự kiện họ tộc",
  "/dashboard/feed": "Bảng tin",
  "/dashboard/fengshui": "Phong thủy & Bát trạch",
  "/dashboard/gallery": "Phòng trưng bày",
  "/dashboard/graves": "Chăm sóc mộ phần",
  "/dashboard/graves/3d": "Khu mộ 3D",
  "/dashboard/groups": "Nhóm gia đình",
  "/dashboard/kinship": "Tên gọi họ hàng",
  "/dashboard/lineage": "Thứ tự gia phả",
  "/dashboard/link-relatives": "Nối người thân",
  "/dashboard/map": "Bản đồ gia phả",
  "/dashboard/members": "Thành viên",
  "/dashboard/members/new": "Thêm thành viên mới",
  "/dashboard/preferences": "Tùy chọn cá nhân",
  "/dashboard/settings/accounts": "Tài khoản của tôi",
  "/dashboard/stats": "Thống kê dòng họ",
  "/dashboard/timeline": "Dòng thời gian",
  "/dashboard/tree": "Cây gia phả",
  "/dashboard/tuvi": "Lá số Tử vi",
  "/dashboard/tuvi/compare": "Xem tuổi hợp",
};

const ADMIN_ONLY = [
  "/admin",
  "/admin/kinship-terms",
  "/dashboard/data",
  "/dashboard/history",
  "/dashboard/invitations",
  "/dashboard/moderation",
  "/dashboard/settings/ai-chat",
  "/dashboard/settings/invitations",
  "/dashboard/users",
];

/** Script errors and failed requests, which a page can hide behind its heading. */
function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400 && response.url().startsWith("http://localhost:8765")) {
      problems.push(`${response.status()} ${response.url()}`);
    }
  });
  return problems;
}

for (const [path, heading] of Object.entries(PAGES)) {
  test(`${path} shows its content on a phone without errors`, async ({ page }) => {
    const problems = watch(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(problems).toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

for (const path of ADMIN_ONLY) {
  test(`${path} is closed to a family editor`, async ({ page }) => {
    await page.goto(path);
    await expect(page).not.toHaveURL(new RegExp(`${path}$`));
  });
}

test("members can be searched and opened", async ({ page }) => {
  await page.goto("/dashboard/members");
  await expect(page.getByText("Nguyễn Bà Tư").first()).toBeVisible();
  await page.getByPlaceholder(/tìm/i).first().fill("Văn Cha");
  await expect(page.getByText("Nguyễn Bà Tư")).toHaveCount(0);
  await page.getByText("Nguyễn Văn Cha").first().click();
  await expect(page.getByRole("dialog").getByText("Nguyễn Văn Cha").first()).toBeVisible();
});

test("members can be shown as a tree", async ({ page }) => {
  await page.goto("/dashboard/members");
  await page.getByRole("button", { name: "Sơ đồ cây" }).click();
  await expect(page.getByText("Nguyễn Cụ Kỵ").first()).toBeVisible();
});

test("member filters open on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/dashboard/members");
  const filters = page.getByTestId("advanced-filters");
  await expect(filters).toBeHidden();
  await page.locator('[aria-controls="member-advanced-filters"]').click();
  await expect(filters).toBeVisible();
});

test("dark mode is remembered", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Tài khoản" }).click();
  await page.getByRole("menuitem", { name: "Chế độ tối" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("the language switcher translates the page", async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto("http://localhost:8765/login");
  await expect(page.getByRole("heading", { name: "Đăng nhập" })).toBeVisible();
  await page.context().addCookies([{ name: "NEXT_LOCALE", value: "en", url: "http://localhost:8765" }]);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  await context.close();
});

test("large text enlarges the page and is kept", async ({ page }) => {
  await page.goto("/dashboard");
  const size = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  const before = await size();
  await page.getByRole("button", { name: "Tài khoản" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Chữ to" }).click();
  await expect.poll(size).toBeGreaterThan(before);
  await page.reload({ waitUntil: "networkidle" });
  expect(await size()).toBeGreaterThan(before);
});

test("a browser that is too old says so", async ({ page }) => {
  await page.goto("/about");
  await expect(page.locator("#old-browser")).toBeHidden();
  await page.addInitScript(() => Reflect.deleteProperty(window, "CSSPropertyRule"));
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator("#old-browser")).toContainText("Trình duyệt này đã cũ");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#old-browser")).toBeVisible();
});
