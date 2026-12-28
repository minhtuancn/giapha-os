/** @jest-environment node */
import { randomUUID } from "crypto";
import { setTombStyle } from "@/app/actions/graves";
import { getDb } from "@/lib/db";

const FAMILY = "00000000-0000-0000-0000-000000000002"; // from the sample data
const permissions = { canEdit: true };

jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/utils/auth/queries", () => ({ getUser: async () => ({ id: "u" }) }));
jest.mock("@/utils/auth/family-access", () => ({
  getScopedDb: async () => jest.requireActual("@/lib/db").getDb("00000000-0000-0000-0000-000000000002"),
  getFamilyPermissions: async () => permissions,
}));

const other = { family: randomUUID(), person: randomUUID() };
const grave = async (id: string) => (await getDb().from("grave_records").select("id, person_id, tomb_style, partner_person_id").eq("id", id).maybeSingle()).data;
let id: string;
let partner: string;

beforeAll(async () => {
  const db = getDb();
  const { data: own } = await db.from("grave_records").select("id, person_id").eq("family_id", FAMILY).limit(1).execute();
  id = own![0].id;
  const { data: people } = await db.from("persons").select("id").eq("family_id", FAMILY).neq("id", own![0].person_id).limit(1).execute();
  partner = people![0].id;
  await db.from("families").insert({ id: other.family, name: "Other", slug: `other-${other.family}` }).execute();
  await db.from("persons").insert({ id: other.person, family_id: other.family, full_name: "Stranger", gender: "male" }).execute();
});

afterAll(async () => {
  permissions.canEdit = true;
  await setTombStyle(id, null, null);
  await getDb().from("persons").delete().eq("id", other.person).execute();
  await getDb().from("families").delete().eq("id", other.family).execute();
});

it("keeps the partner only in a tomb for two", async () => {
  expect(await setTombStyle(id, "double", partner)).toEqual({ ok: true });
  expect(await grave(id)).toMatchObject({ tomb_style: "double", partner_person_id: partner });
  expect(await setTombStyle(id, "round", partner)).toEqual({ ok: true });
  expect(await grave(id)).toMatchObject({ tomb_style: "round", partner_person_id: null });
});

it("refuses a stranger, the person themself, an unknown style and a reader", async () => {
  const before = await grave(id);
  expect((await setTombStyle(id, "double", other.person)).ok).toBe(false);
  expect((await setTombStyle(id, "double", before.person_id)).ok).toBe(false);
  expect((await setTombStyle(id, "castle", null)).ok).toBe(false);
  permissions.canEdit = false;
  expect(await setTombStyle(id, "slab", null)).toEqual({ ok: false, error: "forbidden" });
  expect(await grave(id)).toEqual(before);
});
