/** @jest-environment node */
import { getDb } from "@/lib/db";
import { acceptInvitation, EmailToConfirm } from "@/lib/invitations/accept";
import { randomUUID } from "crypto";

const FAMILY = "00000000-0000-0000-0000-000000000002"; // from the sample data

async function newAccount(email: string) {
  const id = randomUUID();
  for (const [table, row] of [
    ["auth_users", { id, email, password_hash: "x" }],
    ["profiles", { id, role: "member", is_active: false, account_status: "pending" }],
  ] as const) {
    const { error } = await getDb().from(table).insert(row).execute();
    if (error) throw new Error(error);
  }
  return { id, email };
}

async function newInvitation(row: object = {}) {
  const token = randomUUID();
  const { error } = await getDb()
    .from("invitations")
    .insert({ token, family_id: FAMILY, role: "member", max_uses: 1, uses_count: 0, ...row })
    .execute();
  if (error) throw new Error(error);
  return token;
}

const read = async (table: string, column: string, value: string) =>
  (await getDb().from(table).select("*").eq(column, value).maybeSingle()).data;

it("activates the account and adds it to the family", async () => {
  const user = await newAccount(`${randomUUID()}@example.com`);
  const token = await newInvitation({ email: user.email.toUpperCase(), role: "editor" });
  await expect(acceptInvitation(token, user, {}, { emailProven: true })).resolves.toMatchObject({ family_id: FAMILY });
  expect(await read("profiles", "id", user.id)).toMatchObject({ is_active: true, account_status: "active" });
  expect(await read("family_members", "user_id", user.id)).toMatchObject({ family_id: FAMILY, role: "editor" });
});

it("holds an invitation for one address until the address is shown to be the holder's", async () => {
  const user = await newAccount(`${randomUUID()}@example.com`);
  const token = await newInvitation({ email: user.email });
  await expect(acceptInvitation(token, user)).rejects.toBeInstanceOf(EmailToConfirm);
  expect(await read("family_members", "user_id", user.id)).toBeFalsy();
  expect(await read("profiles", "id", user.id)).toMatchObject({ account_status: "pending" });
  await expect(acceptInvitation(token, user, {}, { emailProven: true })).resolves.toMatchObject({ family_id: FAMILY });
});

it("lets only one of two people use the last place", async () => {
  const token = await newInvitation();
  const users = await Promise.all([1, 2].map(() => newAccount(`${randomUUID()}@example.com`)));
  const results = await Promise.allSettled(users.map((user) => acceptInvitation(token, user)));
  expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
  const refused = users[results.findIndex(({ status }) => status === "rejected")];
  expect(await read("profiles", "id", refused.id)).toMatchObject({ account_status: "pending" });
});

it("refuses an invitation for another address or past its date", async () => {
  const user = await newAccount(`${randomUUID()}@example.com`);
  await expect(acceptInvitation(await newInvitation({ email: "other@example.com" }), user)).rejects.toThrow();
  await expect(acceptInvitation(await newInvitation({ expires_at: "2020-01-01T00:00:00Z" }), user)).rejects.toThrow();
  expect(await read("family_members", "user_id", user.id)).toBeFalsy();
});

it("moves updated_at on every update, for clients that sync by it", async () => {
  const [{ id, updated_at: before }] = (
    await getDb().from("persons").select("id, updated_at").eq("family_id", FAMILY).limit(1).execute()
  ).data;
  await getDb().from("persons").update({ note: "changed" }).eq("id", id).execute();
  const { updated_at: after } = await read("persons", "id", id);
  expect(new Date(after).getTime()).toBeGreaterThan(new Date(before).getTime());
});
