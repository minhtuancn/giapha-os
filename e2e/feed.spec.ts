import { type Browser, expect, type Page, test } from "@playwright/test";

// The feed of the sample family, seen by an editor (test@test.com) and by the admin.

const FAMILY = "00000000-0000-0000-0000-000000000002";
test.describe.configure({ mode: "serial" });

const token = async (page: Page) => (await page.context().cookies()).find(({ name }) => name === "access_token")!.value;
const api = async (page: Page, method: string, path: string, data?: unknown) =>
  page.request.fetch(`/api/v1${path}`, { method, data, headers: { Authorization: `Bearer ${await token(page)}`, "x-family-id": FAMILY } });

async function asAdmin(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  await page.goto("/login");
  await page.fill('input[type="email"]', "admin@example.com");
  await page.fill('input[type="password"]', "Test12345!");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard**");
  return page;
}

test("the first page tells the numbers of the family and what happened in it", async ({ page }) => {
  await page.goto("/dashboard");
  const numbers = page.getByRole("list", { name: "Thống kê dòng họ" });
  await expect(numbers.getByRole("link", { name: /Thành viên/ })).toContainText(/[1-9]/);
  await expect(page.getByRole("heading", { name: "Số người theo đời" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: /^Đời 1\d+$/ })).toBeVisible();
  await expect(page.getByRole("feed").getByText(/thêm \d+ người vào gia phả/).first()).toBeVisible();
});

test("a post can be written, reacted to, discussed, changed and deleted", async ({ page, browser }) => {
  const words = `Họp mặt đầu xuân ${Date.now()}`;
  await page.goto("/dashboard");
  await page.getByRole("textbox", { name: "Chia sẻ điều gì đó với gia đình..." }).fill(words);
  await page.getByRole("button", { name: "Đăng", exact: true }).click();
  const post = page.getByRole("article").filter({ hasText: words });
  await expect(post).toBeVisible();

  const admin = await asAdmin(browser);
  await admin.goto("/dashboard/feed");
  const seen = admin.getByRole("article").filter({ hasText: words });
  await seen.getByRole("button", { name: "Yêu thích" }).click();
  await expect(seen.getByRole("button", { name: "Yêu thích" })).toHaveAttribute("aria-pressed", "true");
  // Another reaction takes the place of the first.
  await seen.getByRole("button", { name: "Tưởng nhớ" }).click();
  await expect(seen.getByRole("button", { name: "Yêu thích" })).toHaveAttribute("aria-pressed", "false");
  await expect(seen.getByLabel("1 cảm xúc")).toBeVisible();
  await seen.getByRole("button", { name: "Bình luận", exact: true }).click();
  await seen.getByPlaceholder("Viết bình luận...").fill("Cả nhà sẽ về đông đủ");
  await seen.getByRole("button", { name: "Gửi bình luận" }).click();
  await expect(seen.getByText("Cả nhà sẽ về đông đủ")).toBeVisible();

  // The writer sees both after coming back, without having reacted themselves.
  await page.reload({ waitUntil: "networkidle" });
  await expect(post.getByLabel("1 cảm xúc")).toBeVisible();
  await expect(post.getByRole("button", { name: "Tưởng nhớ" })).toHaveAttribute("aria-pressed", "false");
  await post.getByRole("button", { name: "1 bình luận" }).click();
  await expect(post.getByText("Cả nhà sẽ về đông đủ")).toBeVisible();
  await expect(post.getByRole("button", { name: "Xóa bình luận" })).toHaveCount(0);

  await post.getByRole("button", { name: "Tùy chọn bài viết" }).click();
  await post.getByRole("button", { name: "Sửa bài viết" }).click();
  await post.getByRole("textbox", { name: "Sửa bài viết" }).fill(`${words} tại nhà thờ họ`);
  await post.getByRole("button", { name: "Lưu" }).click();
  await expect(post.getByText(`${words} tại nhà thờ họ`)).toBeVisible();
  await expect(post.getByText("đã sửa")).toBeVisible();

  await post.getByRole("button", { name: "Tùy chọn bài viết" }).click();
  await post.getByRole("button", { name: "Xóa bài viết" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(post).toHaveCount(0);
  await admin.context().close();
});

test("news and reactions of others arrive while the page is open", async ({ page, browser }) => {
  const { post } = await (await api(page, "POST", "/posts", { family_id: FAMILY, content: `Tin trực tiếp ${Date.now()}` })).json();
  await page.clock.install();
  await page.goto(`/dashboard/feed?post=${post.id}`);
  const card = page.getByRole("article").filter({ hasText: post.content });
  await expect(card).toBeVisible();

  const admin = await asAdmin(browser);
  const words = `Bài mới của quản trị ${Date.now()}`;
  await api(admin, "POST", `/posts/${post.id}/reactions`, { type: "like" });
  const own = (await (await api(admin, "POST", "/posts", { family_id: FAMILY, content: words })).json()).post;
  await page.clock.fastForward(26_000);
  await expect(card.getByLabel("1 cảm xúc")).toBeVisible();
  await page.getByRole("button", { name: "Có tin mới" }).click();
  await expect(page.getByText(words)).toBeVisible();

  // Told by name, with a way to the post.
  const { notifications } = await (await api(page, "GET", "/notifications")).json();
  expect(notifications.some(({ link, type }: { link: string; type: string }) => type === "reaction" && link.endsWith(post.id))).toBe(true);
  await api(page, "DELETE", `/posts?id=${post.id}`);
  await api(admin, "DELETE", `/posts?id=${own.id}`);
  await admin.context().close();
});

test("hidden posts and private groups stay with those they are for", async ({ page, browser }) => {
  const admin = await asAdmin(browser);
  const hidden = (await (await api(admin, "POST", "/posts", { family_id: FAMILY, content: "Bài sẽ bị ẩn" })).json()).post;
  expect((await api(admin, "PATCH", `/posts/${hidden.id}/moderate`, { hidden: true })).status()).toBe(200);
  const made = await api(admin, "POST", "/groups", { family_id: FAMILY, name: "Ban trị sự kín" });
  expect(made.status()).toBe(201);
  const { group } = await made.json();
  const secret = (await (await api(admin, "POST", "/posts", { family_id: FAMILY, group_id: group.id, content: "Chuyện trong ban trị sự" })).json()).post;

  const read = async (who: Page, path: string) => (await api(who, "GET", path)).text();
  for (const path of ["/feed", `/feed?post=${hidden.id}`, `/feed?post=${secret.id}`, `/posts?family_id=${FAMILY}`, `/groups/${group.id}/posts`]) {
    const answer = await read(page, path);
    expect(answer, path).not.toContain("Bài sẽ bị ẩn");
    expect(answer, path).not.toContain("Chuyện trong ban trị sự");
  }
  for (const { id } of [hidden, secret]) {
    expect((await api(page, "GET", `/posts/${id}/comments`)).status()).toBe(403);
    expect((await api(page, "POST", `/posts/${id}/reactions`, { type: "like" })).status()).toBe(403);
    expect(await read(page, `/feed/live?since=2020-01-01T00:00:00Z&ids=${id}`)).not.toContain(id);
  }
  const mine = await read(admin, "/feed");
  expect(mine).toContain("Bài sẽ bị ẩn");
  expect(mine).toContain("Chuyện trong ban trị sự");

  for (const { id } of [hidden, secret]) await api(admin, "DELETE", `/posts?id=${id}`);
  await api(admin, "DELETE", `/groups?id=${group.id}`);
  await admin.context().close();
});

test("what is in the feed opens in the family it belongs to", async ({ page }) => {
  for (const [section, target] of [["gallery", "gallery"], ["family-events", "family-events"]]) {
    await page.goto(`/f/gia-pha-nguyen/${section}`);
    await page.waitForURL(`**/dashboard/${target}`);
  }
});

test("an admin pins a post for all, and takes it down", async ({ page, browser }) => {
  const admin = await asAdmin(browser);
  const words = `Lịch giỗ tổ ${Date.now()}`;
  const { post } = await (await api(admin, "POST", "/posts", { family_id: FAMILY, content: words })).json();
  const later = (await (await api(admin, "POST", "/posts", { family_id: FAMILY, content: "Bài sau" })).json()).post;
  expect((await api(page, "PATCH", `/posts/${post.id}/moderate`, { pinned: true })).status()).toBe(403);
  await admin.goto("/dashboard/feed");
  const card = admin.getByRole("article").filter({ hasText: words });
  await card.getByRole("button", { name: "Tùy chọn bài viết" }).click();
  await card.getByRole("button", { name: "Ghim lên đầu" }).click();
  await expect(card.getByText("Đã ghim")).toBeVisible();

  await page.goto("/dashboard/feed");
  await expect(page.getByRole("article").first()).toContainText(words);
  await expect(page.getByRole("article").filter({ hasText: words })).toHaveCount(1);
  await card.getByRole("button", { name: "Tùy chọn bài viết" }).click();
  await card.getByRole("button", { name: "Bỏ ghim" }).click();
  // Other tests post to the same feed at the same time, so look at the order of these two posts only.
  await expect(card.getByText("Đã ghim")).toHaveCount(0);
  await expect(async () => {
    const texts = await admin.getByRole("article").allInnerTexts();
    const [newer, older] = [texts.findIndex((text) => text.includes("Bài sau")), texts.findIndex((text) => text.includes(words))];
    expect(newer).toBeGreaterThanOrEqual(0);
    expect(newer).toBeLessThan(older);
  }).toPass();
  for (const { id } of [post, later]) await api(admin, "DELETE", `/posts?id=${id}`);
  await admin.context().close();
});

test("relatives say whether they come to a day of the family", async ({ page }) => {
  const name = `Họp họ đầu năm ${Date.now()}`;
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const made = await api(page, "POST", "/events", { name, event_date: tomorrow });
  expect(made.status()).toBe(201);
  await page.goto("/dashboard");
  const bar = page.getByRole("group", { name: `Báo tham dự: ${name}` });
  await bar.getByRole("button", { name: "Sẽ về", exact: true }).click();
  await expect(bar.getByRole("button", { name: "Sẽ về", exact: true })).toHaveAttribute("aria-pressed", "true");
  await bar.getByRole("button", { name: "Thêm một người" }).click();
  await bar.getByRole("button", { name: "2 người sẽ về" }).click();
  await expect(bar.getByRole("listitem")).toHaveCount(1);
  await page.reload({ waitUntil: "networkidle" });
  await expect(bar.getByRole("button", { name: "2 người sẽ về" })).toBeVisible();
  await bar.getByRole("button", { name: "Không về" }).click();
  await expect(bar.getByRole("button", { name: "0 người sẽ về" })).toBeVisible();
  await bar.getByRole("button", { name: "Không về" }).click();
  await expect(bar.getByRole("button", { name: /người sẽ về/ })).toHaveCount(0);
  // Nobody answers for a family they do not belong to.
  const foreign = await api(page, "PUT", "/event-replies", { family_id: "00000000-0000-0000-0000-0000000000b0", subject: "founder", occurs_on: "2027-01-01", is_coming: true, guests: 1 });
  expect(foreign.status()).toBe(403);
  await api(page, "DELETE", `/events/${(await made.json()).event.id}`);
});
