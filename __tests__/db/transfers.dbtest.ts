/** @jest-environment node */
import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import { acceptInvitation } from "@/lib/invitations/accept";
import { paymentOverview } from "@/lib/payment/overview";
import { receiptOf } from "@/lib/payment/receipt";
import { decideTransfer, isWaiting, openTransfer, ordersOf, saySent, supporters } from "@/lib/payment/transfers";
import { getPlan } from "@/lib/plan";
import { broughtBy, referralCodeOf, referrerOf } from "@/lib/referral";

const [payer, operator, friend, family] = Array.from({ length: 4 }, () => randomUUID());
const db = getDb();
const token = randomUUID();

beforeAll(async () => {
  const users = [[payer, "member", "Người Trả"], [operator, "super_admin", "Chủ Trang"], [friend, "member", "Bạn Mới"]];
  for (const [table, rows] of [
    ["auth_users", users.map(([id]) => ({ id, email: `${id}@example.com`, password_hash: "x" }))],
    ["profiles", users.map(([id, role, full_name]) => ({ id, role, full_name, is_active: id !== friend, account_status: id === friend ? "pending" : "active" }))],
    ["families", [{ id: family, name: "Họ Trả Tiền", slug: family, status: "active", created_by: payer }]],
    ["family_members", [{ family_id: family, user_id: payer, role: "owner" }]],
    ["invitations", [{ token, family_id: family, invited_by: payer, role: "member" }]],
  ] as const) {
    const { error } = await db.from(table).insert(rows as never).execute();
    if (error) throw new Error(`${table}: ${error}`);
  }
});
afterAll(async () => {
  await db.from("payment_orders").delete().in("created_by", [payer, friend]).execute();
  await db.from("subscriptions").delete().eq("family_id", family).execute();
  await db.from("families").delete().eq("id", family).execute();
  await db.from("profiles").delete().in("id", [payer, operator, friend]).execute();
  await db.from("auth_users").delete().in("id", [payer, operator, friend]).execute();
});
const told = async (user: string) => ((await db.from("notifications").select("type").eq("user_id", user).execute()).data ?? []).map(({ type }: { type: string }) => type);

it("gives a year once the operator found the money, and only once", async () => {
  const transfer = await openTransfer(payer, { familyId: family });
  if (transfer === "waiting") throw new Error("waiting");
  expect(transfer.words).toMatch(/^GTS [0-9A-F]{8}$/);
  // Looking at the code again is no second order.
  expect(await openTransfer(payer, { familyId: family })).toEqual(transfer);

  expect(await saySent(friend, transfer.id)).toBe(false);
  expect(await saySent(payer, transfer.id)).toBe(true);
  expect(await saySent(payer, transfer.id)).toBe(true);
  expect(await told(operator)).toEqual(["payment_sent"]);
  expect(await openTransfer(payer, { familyId: family })).toBe("waiting");
  expect([await isWaiting(payer, family), await isWaiting(friend, family)]).toEqual([true, false]);
  // Whoever only looked at the code does not hide it.
  await openTransfer(friend, { familyId: family });
  expect((await ordersOf(family)).map(({ id }) => id)).toEqual([transfer.id]);
  expect((await getPlan(family)).tier).toBe("free");
  expect(await receiptOf(transfer.id)).toBeNull();

  const decided = await Promise.all([1, 2, 3].map(() => decideTransfer(operator, transfer.id, true)));
  expect(decided.filter(Boolean)).toHaveLength(1);
  const { tier, expiresAt } = await getPlan(family);
  expect(tier).toBe("pro");
  expect(Math.round((new Date(expiresAt!).getTime() - Date.now()) / 86_400_000)).toBe(365);
  expect(await told(payer)).toEqual(["payment_received"]);
  expect(await receiptOf(transfer.id)).toMatchObject({ payer: "Người Trả", family: "Họ Trả Tiền", amount: 199000, provider: "bank" });
  expect(await decideTransfer(operator, transfer.id, false)).toBe(false);
});

it("names those who support the project only when they agreed, and touches no plan", async () => {
  const give = async (note: string, name: string, received: boolean) => {
    const transfer = await openTransfer(payer, { amount: 50_000, note, name });
    if (transfer === "waiting") throw new Error("waiting");
    await saySent(payer, transfer.id);
    expect(await decideTransfer(operator, transfer.id, received)).toBe(true);
  };
  const before = (await getPlan(family)).expiresAt;
  await give("Cảm ơn các bạn", "Bà Năm", true);
  await give("Giấu tên", "", true);
  await give("Chưa gửi", "Bà Năm", false);
  expect(await supporters()).toContainEqual(expect.objectContaining({ name: "Bà Năm", note: "Cảm ơn các bạn" }));
  const notes = (await supporters()).map(({ note }) => note);
  expect(notes).toContain("Cảm ơn các bạn");
  expect(notes).not.toContain("Giấu tên");
  expect(notes).not.toContain("Chưa gửi");
  expect((await getPlan(family)).expiresAt).toBe(before);
});

it("keeps the code of one screen apart from another's", async () => {
  const wish = { amount: 50_000, note: "", name: "" };
  const [first, second] = [await openTransfer(payer, wish), await openTransfer(payer, { ...wish, amount: 100_000 })];
  if (first === "waiting" || second === "waiting") throw new Error("waiting");
  expect(second.words).not.toBe(first.words);
  expect(await openTransfer(payer, wish)).toEqual(first);
  for (let index = 0; index < 32; index++) await openTransfer(payer, { ...wish, note: String(index) });
  const { data } = await db.from("payment_orders").select("id").eq("created_by", payer).eq("status", "pending").execute();
  expect(data).toHaveLength(30);
});

it("notes who brought a new account", async () => {
  const code = await referralCodeOf(payer);
  expect(await referralCodeOf(payer)).toBe(code);
  expect(await referrerOf(code)).toBe(payer);
  expect(await referrerOf("' or 1=1")).toBeNull();
  await acceptInvitation(token, { id: friend });
  expect(await broughtBy(payer)).toBe(1);
  const { referrers, pro, waiting } = await paymentOverview();
  expect(referrers.find(({ id }) => id === payer)).toMatchObject({ people: 1, families: 0 });
  expect(pro.find(({ familyId }) => familyId === family)?.ended).toBe(false);
  expect(waiting.filter(({ payer: name }) => name === "Người Trả")).toEqual([]);
});
