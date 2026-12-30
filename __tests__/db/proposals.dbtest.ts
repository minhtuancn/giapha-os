/** @jest-environment node */
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { changePassword } from "@/lib/auth/password";
import { getDb } from "@/lib/db";
import { askerIn, claimPerson, countWaiting, decideProposal, proposalsFor, proposeChange, whoAmI, withdrawProposal } from "@/lib/proposals/server";

jest.mock("@/lib/auth/revocation", () => ({ revokeAllTokens: jest.fn() }));

// Members propose, the family's editors decide, against a real database.

const FAMILY = randomUUID();
const OTHER = randomUUID();
const EDITOR = randomUUID();
const MEMBER = randomUUID();
const STRANGER = randomUUID();
const PERSON = randomUUID();
const ELSEWHERE = randomUUID();
const GONE = randomUUID();

const db = () => getDb();
async function insert(table: string, rows: object | object[]) {
  const { error } = await db().from(table).insert(rows).execute();
  if (error) throw new Error(`${table}: ${error}`);
}
const one = async (table: string, id: string) => (await db().from(table).select("*").eq("id", id).maybeSingle()).data as Record<string, any>;
const who = async (user: string, family = FAMILY) => (await askerIn(user, family))!;
const waiting = async () => (await proposalsFor(await who(EDITOR))).toDecide;

beforeAll(async () => {
  const users = [EDITOR, MEMBER, STRANGER];
  await insert("auth_users", users.map((id) => ({ id, email: `${id}@example.com`, password_hash: "x" })));
  await insert("profiles", users.map((id) => ({ id, full_name: id === MEMBER ? "nguyen van thu" : "Người khác", role: "member", is_active: true, account_status: "active" })));
  await insert("families", [FAMILY, OTHER].map((id) => ({ id, name: "Họ thử", slug: `prop-${id}`, created_by: EDITOR })));
  await insert("family_members", [{ family_id: FAMILY, user_id: EDITOR, role: "editor" }, { family_id: FAMILY, user_id: MEMBER, role: "member" }, { family_id: OTHER, user_id: STRANGER, role: "owner" }]);
  await insert("persons", [
    { id: PERSON, full_name: "Nguyễn Văn Thử", gender: "male", family_id: FAMILY, birth_day: 1, birth_month: 2, birth_year: 1980, lunar_birth_day: 15, lunar_birth_month: 12, lunar_birth_year: 1979 },
    { id: GONE, full_name: "Nguyễn Cụ", gender: "male", family_id: FAMILY, is_deceased: true },
    { id: ELSEWHERE, full_name: "Người họ khác", gender: "male", family_id: OTHER },
  ]);
});
afterAll(async () => {
  const users = [EDITOR, MEMBER, STRANGER];
  await db().from("notifications").delete().in("user_id", users).execute();
  await db().from("audit_log").delete().in("family_id", [FAMILY, OTHER]).execute();
  await db().from("family_members").delete().in("family_id", [FAMILY, OTHER]).execute();
  await db().from("persons").delete().in("family_id", [FAMILY, OTHER]).execute();
  await db().from("families").delete().in("id", [FAMILY, OTHER]).execute();
  await db().from("profiles").delete().in("id", users).execute();
  await db().from("auth_users").delete().in("id", users).execute();
});

it("changes a record only once an editor approves, with the lunar date following", async () => {
  const member = await who(MEMBER);
  expect(await proposeChange(member, PERSON, { birth_day: 3, full_name: "Nguyễn Văn Thử", generation: 9 }, "theo khai sinh")).toEqual({ ok: true });
  expect((await one("persons", PERSON)).birth_day).toBe(1);
  expect(await countWaiting(member)).toBe(0);

  const [proposal] = await waiting();
  expect(proposal.lines).toEqual([{ field: "birth", before: "1/2/1980", after: "3/2/1980" }]);
  expect(await decideProposal(member, proposal.id, true, "")).toEqual({ ok: false, error: "forbidden" });
  expect(await decideProposal(await who(EDITOR), proposal.id, true, "")).toEqual({ ok: true });
  expect(await decideProposal(await who(EDITOR), proposal.id, false, "")).toEqual({ ok: false, error: "decided" });

  const person = await one("persons", PERSON);
  expect([person.birth_day, person.birth_month, person.birth_year]).toEqual([3, 2, 1980]);
  expect([person.lunar_birth_day, person.lunar_birth_month, person.lunar_birth_year]).toEqual([17, 12, 1979]);
  expect(person.generation).toBeNull();
  const { data: told } = await db().from("notifications").select("user_id").in("type", ["proposal_edit", "proposal_approved"]).in("user_id", [EDITOR, MEMBER]).execute();
  expect(told!.map((row: { user_id: string }) => row.user_id).sort()).toEqual([EDITOR, MEMBER].sort());
});

it("refuses what is wrong, empty, or of another family", async () => {
  const member = await who(MEMBER);
  expect(await proposeChange(member, PERSON, { birth_month: 13 }, "")).toEqual({ ok: false, error: "invalid" });
  expect(await proposeChange(member, PERSON, { full_name: " " }, "")).toEqual({ ok: false, error: "invalid" });
  expect(await proposeChange(member, PERSON, {}, "")).toEqual({ ok: false, error: "unchanged" });
  expect(await proposeChange(member, ELSEWHERE, { full_name: "X" }, "")).toEqual({ ok: false, error: "forbidden" });
  expect(await askerIn(STRANGER, FAMILY)).toBeNull();
});

it("keeps the newest wish, which can be taken back by its sender alone", async () => {
  const member = await who(MEMBER);
  await proposeChange(member, PERSON, { note: "một" }, "");
  await proposeChange(member, PERSON, { note: "hai" }, "");
  const open = await waiting();
  expect(open.map(({ lines }) => lines[0].after)).toEqual(["hai"]);
  await withdrawProposal(await who(STRANGER, OTHER), open[0].id);
  expect(await waiting()).toHaveLength(1);
  await withdrawProposal(member, open[0].id);
  expect(await waiting()).toHaveLength(0);
});

it("finds who a member is by name, and links them after a look by an editor", async () => {
  const member = await who(MEMBER);
  expect(await whoAmI(member)).toMatchObject({ person: null, waiting: null, likely: [PERSON], people: [{ id: PERSON }] });
  expect(await claimPerson(member, GONE)).toEqual({ ok: false, error: "deceased" });
  expect(await claimPerson(member, ELSEWHERE)).toEqual({ ok: false, error: "forbidden" });
  expect(await claimPerson(member, PERSON)).toEqual({ ok: true, linked: false });
  expect((await one("profiles", MEMBER)).linked_person_id).toBeNull();
  expect((await whoAmI(member)).waiting).toBe("Nguyễn Văn Thử");

  const [claim] = await waiting();
  expect(await decideProposal(await who(EDITOR), claim.id, true, "")).toEqual({ ok: true });
  expect((await one("profiles", MEMBER)).linked_person_id).toBe(PERSON);
  // One person, one account.
  expect(await claimPerson(await who(EDITOR), PERSON)).toEqual({ ok: false, error: "taken" });
});

it("changes a password only for whoever knows the old one, except the first", async () => {
  await db().from("auth_users").update({ password_hash: await bcrypt.hash("Cu12345!", 4) }).eq("id", MEMBER).execute();
  await insert("auth_sessions", ["a", "b"].map((name) => ({ user_id: MEMBER, refresh_token_hash: `${name}-${MEMBER}`, expires_at: new Date(Date.now() + 60_000).toISOString() })));
  expect(await changePassword(MEMBER, "sai", "Moi12345!", null)).toBe("wrong_password");
  expect(await changePassword(MEMBER, undefined, "Moi12345!", null)).toBe("wrong_password");
  expect(await changePassword(MEMBER, "Cu12345!", "Moi12345!", null)).toBe("changed");
  expect(await bcrypt.compare("Moi12345!", (await one("auth_users", MEMBER)).password_hash)).toBe(true);
  expect((await db().from("auth_sessions").select("id").eq("user_id", MEMBER).execute()).data).toEqual([]);

  await db().from("auth_users").update({ has_password: false }).eq("id", MEMBER).execute();
  expect(await changePassword(MEMBER, undefined, "Dau12345!", null)).toBe("changed");
  expect(await changePassword(MEMBER, undefined, "Lai12345!", null)).toBe("wrong_password");
});
