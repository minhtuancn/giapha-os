import { expect, test } from "@playwright/test";
import { pageOf } from "./sign-in";

const family = "00000000-0000-0000-0000-000000000002";

test("news is read in the bell and on its page, and unwanted kinds are left out", async ({ browser, page: author }) => {
  test.slow();
  const stamp = Date.now().toString(36);
  const reader = await pageOf(browser, "admin@example.com");
  await reader.goto("/dashboard");
  const token = async (page: typeof author) => (await page.context().cookies()).find(({ name }) => name === "access_token")!.value;
  const call = async (page: typeof author, method: string, path: string, data?: object) =>
    page.request.fetch(`/api/v1${path}`, { method, data, headers: { Authorization: `Bearer ${await token(page)}`, "x-family-id": family } });

  await author.goto("/dashboard");
  const { post } = await (await call(reader, "POST", "/posts", { content: `Tin ${stamp}`, family_id: family })).json();
  expect((await call(author, "POST", `/posts/${post.id}/reactions`, { type: "like" })).ok()).toBe(true);

  await reader.reload({ waitUntil: "networkidle" });
  const bell = reader.getByRole("banner").getByRole("button", { name: /Thông báo, \d+ chưa đọc/ });
  await bell.click();
  const list = reader.getByRole("dialog", { name: "Thông báo" });
  await expect(list.getByText(/bày tỏ cảm xúc/).first()).toBeVisible();
  await list.getByRole("link", { name: "Xem tất cả" }).click();
  await expect(reader).toHaveURL(/\/dashboard\/notifications$/);
  await reader.getByRole("button", { name: "Bài viết", exact: true }).click();
  await expect(reader.getByRole("main").getByText(/bày tỏ cảm xúc/).first()).toBeVisible();
  await reader.getByRole("button", { name: "Đã đọc tất cả" }).click();
  await expect(reader.getByRole("banner").getByRole("button", { name: "Thông báo", exact: true })).toBeVisible();

  // Not wanted any more: another reaction tells nobody.
  const posts = reader.getByRole("checkbox", { name: /^Bài viết/ });
  await posts.uncheck();
  await expect(posts).toBeEnabled();
  const { post: second } = await (await call(reader, "POST", "/posts", { content: `Tin hai ${stamp}`, family_id: family })).json();
  expect((await call(author, "POST", `/posts/${second.id}/reactions`, { type: "like" })).ok()).toBe(true);
  expect((await (await call(reader, "GET", "/notifications?unread=true&group=posts")).json()).unreadCount).toBe(0);
  await posts.check();
  await expect(posts).toBeEnabled();
  for (const id of [post.id, second.id]) await call(reader, "DELETE", `/posts?id=${id}`);
});
