import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { confirmationOf } from "../lib/invitations/confirm-token";
import { pageOf } from "./sign-in";

// The things a family cannot do without, through the real screens and
// database. Each test signs in as the person who would do it.

const stamp = Date.now().toString(36);

async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', "Test12345!");
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/(dashboard|families)/);
}

test("an editor adds an event and it stays after a reload", async ({ page }) => {
  await signIn(page, "test@test.com");
  await page.goto("/dashboard/events");
  await page.getByRole("button", { name: /thêm sự kiện/i }).click();
  const name = `Họp họ ${stamp}`;
  await page.locator('form input[type="text"]').first().fill(name);
  // A month ahead: the events page lists the coming year, so a fixed day can fall outside it.
  const day = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  await page.locator('form input[type="date"]').first().fill(day);
  await page.locator('form button[type="submit"]').click();
  await expect(page.getByText(name).first()).toBeVisible();
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText(name).first()).toBeVisible();
});

test("an editor adds a child and links the parents in the same form", async ({ page }) => {
  await signIn(page, "test@test.com");
  await page.goto("/dashboard/members/new");
  const name = `Nguyễn Con ${stamp}`;

  const choose = async (label: string, person: string) => {
    // By role: while the page streams in, a hidden copy of the form may still be there.
    await page.getByRole("searchbox", { name: label, exact: true }).fill(person);
    await page.getByRole("list", { name: label, exact: true }).getByRole("button", { name: person }).click();
    await expect(page.getByRole("button", { name: `Bỏ chọn ${person}` })).toBeVisible();
  };
  await choose("Cha hoặc mẹ", "Nguyễn Văn Cha");
  await choose("Vợ hoặc chồng", "Nguyễn Bà Tư");
  await expect(page.getByPlaceholder("Ví dụ: 1, 2, 3...").last()).toHaveValue("5");

  await page.fill("#field-fullname", name);
  await page.locator('#member-form button[type="submit"]').first().click();
  await page.waitForURL(/\/dashboard\/members\/[0-9a-f-]{36}/);
  await expect(page.getByRole("heading", { name }).first()).toBeVisible();
  await expect(page.getByText("Nguyễn Văn Cha").first()).toBeVisible();
  await expect(page.getByText("Nguyễn Bà Tư").first()).toBeVisible();

  // The family has no AI yet: the draft button says where to set it up.
  await page.goto(`${new URL(page.url()).pathname}/edit`);
  // Another test may be playing the server's model at this moment.
  await page.route("**/api/v1/ai/biography", (route) => route.fulfill({ status: 400, json: { error: "No model", code: "AI_NOT_CONFIGURED" } }));
  await page.getByRole("button", { name: "Viết nháp bằng AI" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "chưa cấu hình AI" })).toBeVisible();
});

test("a new owner creates a family with a founder and invites relatives", async ({ page }) => {
  test.setTimeout(60_000);
  await signIn(page, "admin@example.com");
  await page.goto("/families/new");
  await page.getByText("Tùy chỉnh", { exact: true }).click();
  for (let step = 0; step < 4; step++) {
    for (const input of await page.locator('input[type="text"]').all()) {
      if ((await input.isVisible()) && !(await input.inputValue())) await input.fill(`Họ Đỗ ${stamp}`);
    }
    const last = page.getByRole("button", { name: /tạo gia phả/i });
    if (await last.count()) {
      await page.locator("textarea").fill(`relative-${stamp}@example.com`);
      await last.first().click();
      break;
    }
    const heading = await page.locator("main").first().innerText();
    await page.getByRole("button", { name: "Tiếp theo" }).click();
    await expect.poll(() => page.locator("main").first().innerText()).not.toBe(heading);
  }
  await expect(page).not.toHaveURL(/\/families\/new/);
  await page.goto("/dashboard/members");
  await expect(page.getByText(`Họ Đỗ ${stamp}`).first()).toBeVisible();
});

test("the first request after signing in names a family", async ({ page }) => {
  await signIn(page, "admin@example.com");
  await page.goto("about:blank");
  await page.context().clearCookies({ name: "current_family_id" });
  await page.addInitScript(() => localStorage.removeItem("current_family_id"));
  const request = page.waitForRequest(/\/api\/v1\/persons/);
  await page.goto("/dashboard/stats");
  expect(await (await request).headerValue("x-family-id")).toBeTruthy();
});

test("an administrator downloads a backup of the family", async ({ page }) => {
  await signIn(page, "admin@example.com");
  await page.goto("/dashboard/data?family=gia-pha-nguyen");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Xuất JSON" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.json$/);
});

test("a payment confirmed by VNPay gives the family a year of Pro", async ({ page }) => {
  const secret = process.env.VNPAY_HASH_SECRET;
  test.skip(!secret, "VNPAY_HASH_SECRET is not set for this run");
  await signIn(page, "admin@example.com");
  await page.goto("/dashboard/plan");

  // VNPay itself is replaced: read the order from the address, sign the answer.
  let order = new URLSearchParams();
  await page.route("https://sandbox.vnpayment.vn/**", (route) => {
    order = new URL(route.request().url()).searchParams;
    return route.fulfill({ body: "VNPay" });
  });
  await page.getByRole("button", { name: /199\.000đ/ }).click();
  await page.waitForURL(/sandbox\.vnpayment\.vn/);
  const answer = new URLSearchParams({
    vnp_Amount: order.get("vnp_Amount")!,
    vnp_ResponseCode: "00",
    vnp_TransactionNo: "1",
    vnp_TransactionStatus: "00",
    vnp_TxnRef: order.get("vnp_TxnRef")!,
  });
  const signature = createHmac("sha512", secret!).update(answer.toString()).digest("hex");
  await page.goto(`/api/v1/payment/vnpay/return?${answer}&vnp_SecureHash=${signature}`);

  await expect(page.getByRole("status").filter({ hasText: "Đã nhận thanh toán" })).toBeVisible();
  // While the page streams in, React keeps a hidden copy outside main.
  await expect(page.getByRole("main").getByText(/Dùng đến ngày/)).toBeVisible();
  await expect(page.getByText("Đã thanh toán", { exact: true }).first()).toBeVisible();
});

test("an administrator saves reminders for their own family", async ({ page }) => {
  await signIn(page, "admin@example.com");
  await page.goto("/dashboard/settings?family=gia-pha-nguyen");
  const toggle = page.getByRole("button", { name: "Bật thông báo email" });
  if ((await toggle.getAttribute("aria-pressed")) !== "true") await toggle.click();
  const recipient = `reminders-${stamp}@example.com`;
  await page.getByPlaceholder("example@email.com").fill(recipient);
  await page.getByPlaceholder("example@email.com").press("Enter");
  const card = page.locator("div", { has: toggle }).filter({ hasText: recipient }).last();
  await card.getByRole("button", { name: /^lưu/i }).click();
  await expect(page.getByText(/đã lưu/i).first()).toBeVisible();
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("listitem").getByText(recipient)).toBeVisible();
});

test("a relative without an account joins through the invitation link", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await signIn(page, "admin@example.com");
  await page.goto("/dashboard/settings/invitations?family=gia-pha-nguyen");
  await page.getByRole("button", { name: /tạo link mời/i }).first().click();
  const email = `invited-${stamp}@example.com`;
  await page.locator('form input[type="email"]').fill(email);
  await page.locator('form button[type="submit"]').click();
  // Older invitations are on the page too, and a link only admits its own address.
  const invitation = page.getByRole("listitem").filter({ hasText: email });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await invitation.getByRole("button", { name: /copy link/i }).click();
  await expect(invitation.getByRole("button", { name: "Đã copy" })).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  const path = link.match(/\/join\/[0-9a-f]{64}/)![0];

  const guest = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guestPage = await guest.newPage();
  await invitation.getByRole("button", { name: "Tạm dừng" }).click();
  await expect(invitation.getByRole("button", { name: "Mở lại" })).toBeVisible();
  await guestPage.goto(`http://localhost:8765${path}`);
  await expect(guestPage.getByText("Lời mời đang tạm dừng")).toBeVisible();
  await invitation.getByRole("button", { name: "Mở lại" }).click();
  await expect(invitation.getByRole("button", { name: "Tạm dừng" })).toBeVisible();
  await guestPage.goto(`http://localhost:8765${path}`);
  // By role: while the page streams in, React keeps a hidden copy of the form.
  const next = guestPage.getByRole("button", { name: "Tiếp tục" });
  const fullName = guestPage.locator('input[autocomplete="name"], input[name="full_name"], input[name="fullName"]');
  // On a slow machine the form may be filled before React listens to it.
  await expect(async () => {
    await guestPage.fill('input[name="email"]', email);
    await guestPage.fill('input[name="password"]', "Test12345!");
    await guestPage.locator('input[type="password"]').nth(1).fill("Test12345!");
    await next.click();
    await expect(fullName).toBeVisible({ timeout: 2000 });
  }).toPass();
  await fullName.fill("Người Được Mời");
  await next.click();
  const registered = guestPage.waitForResponse((answer) => answer.url().endsWith("/api/v1/auth/register"));
  await guestPage.getByRole("button", { name: "Hoàn tất" }).click();
  const { user_id } = await (await registered).json();
  // The link is for one address, so the newcomer opens the mail sent there; the tests have no mail service.
  await expect(guestPage.getByText(/chưa gửi được thư xác nhận/).filter({ visible: true })).toBeVisible();
  await guestPage.goto(`http://localhost:8765/api/v1/auth/confirm-invitation?c=${encodeURIComponent(confirmationOf(path.slice("/join/".length), user_id, email))}`);
  await expect(guestPage.getByText("Đã xác nhận email và vào gia phả. Hãy đăng nhập.").filter({ visible: true })).toBeVisible();
  // As above, the form may be filled before React listens to it.
  await expect(async () => {
    await guestPage.locator('input[name="email"]:visible').fill(email);
    await guestPage.locator('input[name="password"]:visible').fill("Test12345!");
    await guestPage.locator('form button[type="submit"]:visible').click();
    await guestPage.waitForURL(/\/dashboard/, { timeout: 5000 });
  }).toPass();
  await guestPage.goto("http://localhost:8765/dashboard/welcome");
  await expect(guestPage.getByRole("heading", { name: "Bạn là ai trong gia phả?" })).toBeVisible();
  await guestPage.goto("http://localhost:8765/dashboard/members");
  await expect(guestPage.getByText(/Nguyễn/).first()).toBeVisible();

  await page.reload({ waitUntil: "networkidle" });
  await expect(invitation.getByText("Đã vào: Người Được Mời")).toBeVisible();

  // The newcomer only reads, so a correction goes through an editor.
  const token = (await guest.cookies()).find(({ name }) => name === "access_token")!.value;
  const found = await guestPage.request.get("http://localhost:8765/api/v1/persons", { headers: { authorization: `Bearer ${token}` } });
  const person = (await found.json()).persons.find((one: { full_name: string }) => one.full_name === "Nguyễn Bà Tư");
  await guestPage.goto(`http://localhost:8765/dashboard/members/${person.id}`);
  await guestPage.getByRole("link", { name: "Đề xuất sửa" }).last().click();
  await expect(guestPage.getByRole("heading", { level: 1, name: /Đề xuất sửa: Nguyễn Bà Tư/ })).toBeVisible();
  await expect(async () => {
    await guestPage.getByLabel("Tên khác").fill(`Bà Tư ${stamp}`);
    await guestPage.getByRole("button", { name: "Gửi đề xuất" }).click();
    await expect(guestPage.getByText("Đã gửi đề xuất.", { exact: false })).toBeVisible({ timeout: 3000 });
  }).toPass();

  await page.goto("/dashboard/proposals");
  const proposal = page.getByRole("listitem").filter({ hasText: `Bà Tư ${stamp}` });
  await proposal.getByRole("button", { name: "Duyệt", exact: true }).click();
  await expect(proposal.getByText(/đã duyệt/)).toBeVisible();
  await guestPage.goto(`http://localhost:8765/dashboard/members/${person.id}`);
  await expect(guestPage.getByText(`Bà Tư ${stamp}`).first()).toBeVisible();

  // Their own password: the old one is needed, and this device stays signed in.
  await guestPage.goto("http://localhost:8765/dashboard/account");
  const password = guestPage.locator("#password");
  const change = async (current: string) => {
    await password.getByLabel("Mật khẩu hiện tại").fill(current);
    await password.getByLabel("Mật khẩu mới", { exact: true }).fill("Moi12345!");
    await password.getByLabel("Nhập lại mật khẩu mới").fill("Moi12345!");
    await password.getByRole("button", { name: "Lưu mật khẩu" }).click();
  };
  await change("Sai12345!");
  await expect(password.getByText("Mật khẩu hiện tại chưa đúng.")).toBeVisible();
  await change("Test12345!");
  await expect(password.getByText(/Đã đổi mật khẩu/)).toBeVisible();
  await guestPage.reload({ waitUntil: "networkidle" });
  await expect(guestPage.getByRole("heading", { level: 1, name: "Tài khoản của tôi" })).toBeVisible();
  const old = await guestPage.request.get("http://localhost:8765/api/v1/me", { headers: { authorization: `Bearer ${token}` } });
  expect(old.status()).toBe(401);
  await guest.close();
});

test("someone without an invitation is told to wait for approval", async ({ request }) => {
  const account = { email: `waiting-${stamp}@example.com`, password: "Test12345!" };
  expect((await request.post("/api/v1/auth/register", { data: account })).status()).toBe(201);
  const response = await request.post("/api/v1/auth/login", { data: account });
  expect(response.status()).toBe(403);
  expect((await response.json()).code).toBe("ACCOUNT_PENDING");
});

test("wrong passwords are limited, correct ones are not", async ({ request }) => {
  // An address of its own, so the limit does not reach the other tests.
  const headers = { "x-forwarded-for": `198.51.100.${Math.floor(Math.random() * 250) + 1}` };
  const attempt = (password: string) =>
    request.post("/api/v1/auth/login", { headers, data: { email: "test@test.com", password } });
  for (let i = 0; i < 3; i++) expect((await attempt("Test12345!")).status()).toBe(200);
  const statuses = [];
  for (let i = 0; i < 31; i++) statuses.push((await attempt("wrong-password")).status());
  expect(statuses.slice(0, 30)).toEqual(Array(30).fill(401));
  expect(statuses[30]).toBe(429);
});

test("a session without 'remember me' survives a new tab", async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] }, baseURL: "http://localhost:8765" });
  const first = await context.newPage();
  await first.goto("/login");
  await first.getByRole("main").getByText("Ghi nhớ đăng nhập").click();
  await expect(first.locator('input[type="checkbox"]')).not.toBeChecked();
  await first.fill('input[name="email"]', "test@test.com");
  await first.fill('input[name="password"]', "Test12345!");
  await first.click('button[type="submit"]');
  await first.waitForURL(/\/dashboard/);

  const second = await context.newPage();
  await second.goto("/dashboard/members");
  await expect(second.locator("[data-testid='advanced-filters']")).toBeVisible();
  await first.goto("/dashboard/members");
  await expect(first).toHaveURL(/\/dashboard\/members/);
  await context.close();
});

// Here, since the tests of one file wait for each other and others above register.
test("the operator closes registration, and the sign-in page and the API follow", async ({ browser }) => {
  const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const admin = await pageOf(browser, "super@test.com");
  const page = await visitor.newPage();
  const form = page.getByRole("button", { name: "Chưa có tài khoản? Đăng ký ngay" });
  await admin.goto("/admin/system-settings");
  const toggle = admin.getByRole("switch", { name: "Cho phép đăng ký tài khoản mới" });
  try {
    await expect(toggle).toBeChecked();
    await toggle.click();
    await expect(admin.getByText("Đã lưu", { exact: false })).toBeVisible();
    await page.goto("/login");
    await expect(page.getByRole("main").getByText("tạm dừng nhận đăng ký mới")).toBeVisible();
    await expect(form).toBeHidden();
    const refused = await visitor.request.post("/api/v1/auth/register", { data: { email: "closed@example.com", password: "Test12345!" } });
    expect(refused.status()).toBe(403);
  } finally {
    if (!(await toggle.isChecked())) {
      const saved = admin.waitForResponse((response) => response.url().endsWith("/api/v1/settings") && response.request().method() === "PUT");
      await toggle.click();
      await saved;
    }
    await admin.context().close();
  }
  await page.goto("/login?error=link_first");
  await expect(form).toBeVisible();
  await expect(page.getByRole("main").getByText("Hãy đăng nhập bằng mật khẩu rồi liên kết")).toBeVisible();
  await visitor.close();
});

test("someone being edited stays in their own family, whichever comes first in the list", async ({ page }) => {
  await signIn(page, "test@test.com");
  await page.route("**/api/v1/families", (route) =>
    route.fulfill({
      json: {
        families: [
          { id: "00000000-0000-0000-0000-0000000000aa", name: "Another family", slug: "another" },
          { id: "00000000-0000-0000-0000-000000000002", name: "Their own family", slug: "own" },
        ],
      },
    }),
  );
  await page.goto("/dashboard/members/10000000-0000-0000-0000-000000000001/edit");
  await expect(page.getByRole("main").getByText("Người này thuộc gia phả Their own family")).toBeVisible();
  await expect(page.getByRole("option", { name: "Another family" })).toHaveCount(0);
});
