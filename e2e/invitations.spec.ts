import { expect, type Page, test } from "@playwright/test";
import { pageOf } from "./sign-in";

// An admin makes an invitation link; somebody new opens it, registers and is in the family at once.

const FAMILY = "00000000-0000-0000-0000-000000000002";
test.describe.configure({ mode: "serial" });

const bearer = async (page: Page) => `Bearer ${(await page.context().cookies()).find(({ name }) => name === "access_token")!.value}`;

async function newestInvitation(admin: Page): Promise<{ id: string; token: string; uses_count: number }> {
  const answer = await admin.request.get("/api/v1/invitations?limit=1", { headers: { Authorization: await bearer(admin), "x-family-id": FAMILY } });
  expect(answer.ok()).toBe(true);
  return (await answer.json()).invitations[0];
}

test("somebody invited by link registers and is in the family", async ({ browser }) => {
  const admin = await pageOf(browser, "admin@example.com");
  await admin.goto("/dashboard/settings/invitations");
  await admin.getByRole("button", { name: "Tạo link mời" }).first().click();
  await admin.locator('form input[type="number"]').first().fill("1");
  await admin.locator('form button[type="submit"]').click();
  await expect(admin.getByText(/0\s*\/\s*1/).first()).toBeVisible();
  const { token } = await newestInvitation(admin);

  // A stranger sees which family invites them.
  const guest = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  await guest.goto(`/join/${token}`);
  await expect(guest.getByText(/Gia Phả Nguyễn/).first()).toBeVisible();

  const email = `moi-${Date.now()}@example.com`;
  const joined = await guest.request.post("/api/v1/auth/register", { data: { email, password: "Test12345!", full_name: "Người Được Mời", invitation_token: token } });
  expect(joined.status()).toBe(201);
  expect((await joined.json()).family_id).toBe(FAMILY);

  // In the family at once, with no wait for approval.
  const member = await pageOf(browser, email);
  const families = await member.request.get("/api/v1/families", { headers: { Authorization: await bearer(member) } });
  expect(JSON.stringify(await families.json())).toContain(FAMILY);

  // The link was for one person: the next one waits for approval like anyone else.
  const late = await guest.request.post("/api/v1/auth/register", { data: { email: `tre-${Date.now()}@example.com`, password: "Test12345!", invitation_token: token } });
  expect((await late.json()).family_id).toBeUndefined();
  expect((await newestInvitation(admin)).uses_count).toBe(1);

  await Promise.all([admin, guest, member].map((page) => page.context().close()));
});
