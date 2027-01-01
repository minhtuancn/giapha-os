import { expect, type Page, test } from "@playwright/test";
import { pageOf } from "./sign-in";

// An admin makes an invitation link; somebody new opens it, registers and is in the family at once.

const FAMILY = "00000000-0000-0000-0000-000000000002";
test.describe.configure({ mode: "serial" });

const bearer = async (page: Page) => `Bearer ${(await page.context().cookies()).find(({ name }) => name === "access_token")!.value}`;

/** The invitation for this address: other tests make invitations at the same time. */
async function invitationFor(admin: Page, email: string): Promise<{ id: string; token: string; uses_count: number }> {
  const answer = await admin.request.get("/api/v1/invitations?limit=1000", { headers: { Authorization: await bearer(admin), "x-family-id": FAMILY } });
  expect(answer.ok()).toBe(true);
  const found = ((await answer.json()).invitations as Array<{ id: string; token: string; uses_count: number; email: string | null }>).find((invitation) => invitation.email === email);
  expect(found).toBeTruthy();
  return found!;
}

test("somebody invited by link registers and is in the family", async ({ browser }) => {
  const admin = await pageOf(browser, "admin@example.com");
  await admin.goto("/dashboard/settings/invitations");
  const email = `moi-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  await admin.getByRole("button", { name: "Tạo link mời" }).first().click();
  await admin.getByPlaceholder("Chỉ mời đúng email này").fill(email);
  await admin.locator('form input[type="number"]').first().fill("1");
  await admin.locator('form button[type="submit"]').click();
  await expect(admin.locator('form input[type="number"]')).toHaveCount(0);
  const { token } = await invitationFor(admin, email);

  // A stranger sees which family invites them.
  const guest = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  await guest.goto(`/join/${token}`);
  await expect(guest.getByText(/Gia Phả Nguyễn/).first()).toBeVisible();

  const joined = await guest.request.post("/api/v1/auth/register", { data: { email, password: "Test12345!", full_name: "Người Được Mời", invitation_token: token } });
  expect(joined.status()).toBe(201);
  expect((await joined.json()).family_id).toBe(FAMILY);

  // In the family at once, with no wait for approval.
  const member = await pageOf(browser, email);
  const families = await member.request.get("/api/v1/families", { headers: { Authorization: await bearer(member) } });
  expect(JSON.stringify(await families.json())).toContain(FAMILY);

  // The link was for one person at one address: anybody else waits for approval like anyone else.
  const late = await guest.request.post("/api/v1/auth/register", { data: { email: `tre-${Date.now()}@example.com`, password: "Test12345!", invitation_token: token } });
  expect((await late.json()).family_id).toBeUndefined();
  expect((await invitationFor(admin, email)).uses_count).toBe(1);

  await Promise.all([admin, guest, member].map((page) => page.context().close()));
});
