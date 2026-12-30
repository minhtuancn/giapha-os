import { expect, test } from "@playwright/test";
import { pageOf, pick } from "./sign-in";

const stamp = Date.now().toString(36);

test("support is sent by transfer, found by the operator, and has a receipt", async ({ browser }) => {
  const operator = await pageOf(browser, "super@test.com");
  await operator.goto("/admin/subscriptions");
  await operator.waitForLoadState("networkidle");
  const account = operator.locator("#receiver");
  await pick(account.getByRole("combobox", { name: "Ngân hàng" }), "Vietcombank");
  await account.getByLabel("Số tài khoản").fill("0011 0012 345");
  await account.getByLabel("Chủ tài khoản").fill("NGUYEN VAN A");
  await account.getByRole("button", { name: "Lưu" }).click();
  await expect(account.getByRole("status")).toHaveText("Đã lưu.");

  const giver = await pageOf(browser, "test@test.com");
  await giver.goto("/dashboard/plan");
  await giver.waitForLoadState("networkidle");
  await expect(giver.getByRole("button", { name: "Chuyển khoản ngân hàng" })).toBeVisible();
  await expect(giver.getByLabel("Link giới thiệu của bạn")).toHaveValue(/\/gioi-thieu\/[a-z2-9]{8}$/);

  await giver.goto("/ung-ho");
  await giver.waitForLoadState("networkidle");
  await giver.getByRole("button", { name: /^50\.000/ }).click();
  await giver.getByLabel(/Lời nhắn/).fill(`Cảm ơn ${stamp}`);
  await giver.getByLabel(/Ghi tên/).check();
  await giver.getByLabel("Tên muốn ghi").fill("Bà Năm");
  await giver.getByRole("button", { name: "Tạo mã chuyển khoản" }).click();
  await expect(giver.getByRole("img", { name: "Mã QR chuyển khoản" })).toBeVisible();
  const words = await giver.getByText(/^GTS [0-9A-F]{8}$/).innerText();
  await giver.getByRole("button", { name: "Tôi đã chuyển khoản" }).click();
  await expect(giver.getByRole("status")).toContainText("Cảm ơn bạn");

  await operator.reload({ waitUntil: "networkidle" });
  await operator.waitForLoadState("networkidle");
  const waiting = operator.getByRole("listitem").filter({ hasText: words }).filter({ has: operator.getByRole("button", { name: "Đã nhận tiền" }) });
  await waiting.getByRole("button", { name: "Đã nhận tiền" }).click();
  await expect(waiting).toHaveCount(0);
  await expect(operator.getByRole("listitem").filter({ hasText: words }).getByRole("link", { name: "Biên nhận" })).toBeVisible();

  await giver.goto("/ung-ho");
  await giver.waitForLoadState("networkidle");
  const address = (await giver.getByRole("link", { name: "Biên nhận" }).first().getAttribute("href"))!;
  await giver.goto(address);
  await giver.waitForLoadState("networkidle");
  await expect(giver.getByRole("heading", { level: 1 })).toHaveText("Biên nhận");
  await expect(giver.getByText(words.replace("GTS ", ""))).toBeVisible();
  const stranger = await pageOf(browser, "b@test.com");
  await stranger.goto(address);
  await stranger.waitForLoadState("networkidle");
  await expect(stranger.getByText("Không tìm thấy trang")).toBeVisible();
  await expect(stranger.getByText(words.replace("GTS ", ""))).toHaveCount(0);

  await stranger.goto("/ung-ho");
  await stranger.waitForLoadState("networkidle");
  await expect(stranger.getByText(`Cảm ơn ${stamp}`)).toBeVisible();
  const table = await operator.request.get("/api/admin/payments");
  expect(await table.text()).toContain(words);
  expect((await stranger.request.get("/api/admin/payments")).status()).toBe(403);
});

test("a referral link remembers who sent it", async ({ request }) => {
  const answer = await request.get("/gioi-thieu/abcdefgh", { maxRedirects: 0 });
  expect(answer.status()).toBe(303);
  expect(answer.headers()["set-cookie"]).toMatch(/^referral=abcdefgh;.*HttpOnly/i);
  const wrong = await request.get("/gioi-thieu/%3Cscript%3E", { maxRedirects: 0 });
  expect(wrong.headers()["set-cookie"] ?? "").not.toContain("referral");
});
