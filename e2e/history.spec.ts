import { expect, test } from "@playwright/test";

const stamp = Date.now().toString(36);
const NAME = `Người Ghi Sử ${stamp}`;
const CHILD = `Con Ghi Sử ${stamp}`;

test("the history keeps every change, also of a deleted member", async ({ page, context }) => {
  const token = (await page.context().cookies()).find((cookie) => cookie.name === "access_token")!.value;
  const headers = { Authorization: `Bearer ${token}` };
  const add = async (data: object) => ((await (await page.request.post("/api/v1/persons", { headers, data })).json()) as { person: { id: string } }).person.id;
  const id = await add({ full_name: NAME, gender: "male", birth_year: 1950 });
  const child = await add({ full_name: CHILD, gender: "male" });
  expect((await page.request.patch(`/api/v1/persons/${id}`, { headers, data: { full_name: NAME, birth_year: 1951 } })).ok()).toBe(true);
  expect((await page.request.patch(`/api/v1/persons/${id}/details`, { headers, data: { phone_number: "0912345678" } })).ok()).toBe(true);
  const link = (await (await page.request.post("/api/v1/relationships", { headers, data: { person_a: id, person_b: child, type: "biological_child" } })).json()) as { relationship: { id: string } };
  expect((await page.request.delete(`/api/v1/relationships/${link.relationship.id}`, { headers })).status()).toBe(204);
  expect((await page.request.delete(`/api/v1/persons/${id}`, { headers })).status()).toBe(204);

  // Only those who run the family see its history.
  const login = await page.request.post("/api/v1/auth/login", { data: { email: "admin@example.com", password: "Test12345!" } });
  const { access_token } = (await login.json()) as { access_token: string };
  await context.addCookies([{ name: "access_token", value: access_token, domain: "localhost", path: "/" }]);
  await page.goto(`/dashboard/history?person=${encodeURIComponent(NAME)}`);
  const row = (text: string) => page.getByRole("row").filter({ hasText: NAME }).filter({ hasText: text });
  await expect(row("Tạo mới")).toHaveCount(1);
  await expect(row("Ngày sinh")).toContainText("?/?/1950");
  await expect(row("Ngày sinh")).toContainText("?/?/1951");
  await expect(row("Số điện thoại")).toHaveCount(1);
  await expect(row("Số điện thoại")).not.toContainText("0912345678");
  await expect(row(CHILD)).toHaveCount(2);
  await expect(row("Xoá")).toHaveCount(1);
  await expect(row("Xoá")).toContainText("test@test.com");
  await page.request.delete(`/api/v1/persons/${child}`, { headers });
});
