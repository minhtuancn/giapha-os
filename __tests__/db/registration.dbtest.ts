/** @jest-environment node */
import { randomUUID } from "crypto";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/v1/auth/register/route";
import { accountOf, type SocialIdentity } from "@/lib/auth/social-account";
import { getDb } from "@/lib/db";

jest.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
jest.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));

const mark = randomUUID().slice(0, 8);
const mail = (name: string) => `${name}-${mark}@example.com`;
const family = randomUUID();
const invitation = randomUUID();
let address = 0;
const register = async (email: string, invitation_token?: string) => {
  const response = await POST(new NextRequest("http://localhost/api/v1/auth/register", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.9.0.${++address}`, "x-real-ip": `10.9.0.${address}` },
    body: JSON.stringify({ email, password: "Test12345!", full_name: "Người Thử", invitation_token }),
  }));
  return { status: response.status, ...(await response.json()) };
};
const door = async (open: boolean) => {
  const { error } = await getDb().from("system_settings").upsert({ key: "platform", value: { registration_enabled: open }, updated_at: new Date().toISOString() }, { onConflict: "key" }).execute();
  if (error) throw new Error(error);
};
const google = (values: Partial<SocialIdentity> = {}): SocialIdentity => ({ provider: "google", accountId: `g-${mark}`, email: mail("google"), emailVerified: true, name: "Người Google", avatarUrl: null, ...values });
const profile = async (email: string, values?: object) => {
  const db = getDb();
  const { data: user } = await db.from("auth_users").select("id").eq("email", email).maybeSingle();
  if (values) await db.from("profiles").update(values).eq("id", user!.id).execute();
  return user && (await db.from("profiles").select("account_status, is_active").eq("id", user.id).maybeSingle()).data;
};

beforeAll(async () => {
  process.env.JWT_SECRET ??= "x".repeat(64);
  const db = getDb();
  const { data: users } = await db.from("profiles").select("id").order("created_at").limit(1).execute();
  await db.from("families").insert({ id: family, name: "Họ thử", slug: `reg-${family}`, created_by: users![0].id }).execute();
  const { error } = await db.from("invitations").insert({ family_id: family, token: invitation, role: "member", email: mail("guest"), max_uses: 1, uses_count: 0, invited_by: users![0].id }).execute();
  if (error) throw new Error(error);
});
afterAll(async () => {
  const db = getDb();
  await door(true);
  const emails = ["stranger", "guest", "google", "known", "later", "invited", "closed"].map(mail);
  const { data } = await db.from("auth_users").select("id").in("email", emails).execute();
  const ids = (data ?? []).map((user: { id: string }) => user.id);
  await db.from("invitations").delete().eq("family_id", family).execute();
  await db.from("family_members").delete().eq("family_id", family).execute();
  await db.from("families").delete().eq("id", family).execute();
  if (ids.length) {
    await db.from("accounts").delete().in("user_id", ids).execute();
    await db.from("profiles").delete().in("id", ids).execute();
    await db.from("auth_users").delete().in("id", ids).execute();
  }
});

it("lets nobody but the invited make an account while registration is closed", async () => {
  await door(false);
  expect(await register(mail("stranger"))).toMatchObject({ status: 403, code: "REGISTRATION_CLOSED" });
  expect(await register(mail("stranger"), "made-up")).toMatchObject({ status: 403 });
  // The invitation names another address.
  expect(await register(mail("stranger"), invitation)).toMatchObject({ status: 403 });
  expect(await profile(mail("stranger"))).toBeNull();
  // The invitation is for the guest's address: the account waits until the mail sent there is opened.
  const guest = await register(mail("guest"), invitation);
  expect(guest).toMatchObject({ status: 201, account_status: "pending", email_confirmation: "not_sent" });
  expect(guest.family_id).toBeUndefined();
  expect(await accountOf(google())).toEqual({ refused: "registration_closed" });
  expect(await profile(mail("google"))).toBeNull();
  await door(true);
  expect(await register(mail("stranger"))).toMatchObject({ status: 201, account_status: "pending" });
});

it("makes a new Google account wait for approval, and keeps a locked one out", async () => {
  expect(await accountOf(google())).toEqual({ refused: "pending" });
  expect(await profile(mail("google"))).toEqual({ account_status: "pending", is_active: false });
  await profile(mail("google"), { account_status: "active", is_active: true });
  expect(await accountOf(google({ email: null }))).toMatchObject({ user: { email: mail("google") }, claims: { role: "member", is_active: true } });
  await profile(mail("google"), { account_status: "disabled", is_active: false });
  expect(await accountOf(google())).toEqual({ refused: "disabled" });
});

it("opens an existing account only for an address the provider has checked", async () => {
  await register(mail("known"));
  await profile(mail("known"), { account_status: "active", is_active: true, role: "admin" });
  const facebook = google({ provider: "facebook", accountId: `f-${mark}`, email: mail("known"), emailVerified: false });
  expect(await accountOf(facebook)).toEqual({ refused: "link_first" });
  expect(await accountOf(google({ accountId: `g2-${mark}`, email: mail("known").toUpperCase() }))).toMatchObject({ claims: { role: "admin" } });
  expect(await accountOf(google({ accountId: `g3-${mark}`, email: null }))).toEqual({ refused: "no_email" });
});

const invite = async (values: object = {}) => {
  const token = randomUUID().replace(/-/g, "");
  const { data: users } = await getDb().from("profiles").select("id").order("created_at").limit(1).execute();
  const { error } = await getDb().from("invitations").insert({ family_id: family, token, role: "member", max_uses: 2, uses_count: 0, invited_by: users![0].id, ...values }).execute();
  if (error) throw new Error(error);
  return token;
};

it("takes a Google sign-in with an invitation straight into the family, and says who used it", async () => {
  await door(false);
  const token = await invite();
  const person = google({ accountId: `gi-${mark}`, email: mail("invited") });
  const account = await accountOf(person, token);
  expect(account).toMatchObject({ familyId: family, claims: { account_status: "active" } });
  const { data: uses } = await getDb().from("invitation_uses").select("user_id, invitations(token)").eq("user_id", (account as { user: { id: string } }).user.id).execute();
  expect(uses).toHaveLength(1);
  // Coming back costs no second use.
  await accountOf(person, token);
  const { data: after } = await getDb().from("invitations").select("uses_count").eq("token", token).maybeSingle();
  expect(after!.uses_count).toBe(1);
  const { data: user } = await getDb().from("auth_users").select("has_password").eq("email", mail("invited")).maybeSingle();
  expect(user!.has_password).toBe(false);
});

it("does not open closed accounts, nor doors that are paused", async () => {
  await door(true);
  const person = google({ accountId: `gc-${mark}`, email: mail("closed") });
  await accountOf(person);
  await profile(mail("closed"), { account_status: "active", is_active: false });
  expect(await accountOf(person, await invite())).toEqual({ refused: "disabled" });
  expect(await profile(mail("closed"))).toMatchObject({ is_active: false });

  await door(false);
  const paused = await invite({ paused_at: new Date().toISOString() });
  expect(await accountOf(google({ accountId: `gp-${mark}`, email: mail("later") }), paused)).toEqual({ refused: "registration_closed" });
});
