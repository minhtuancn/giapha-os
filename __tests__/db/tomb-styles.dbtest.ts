/** @jest-environment node */
import { randomUUID } from "crypto";
import { setTombDesign } from "@/app/actions/graves";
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
const design = (style: string | null, partnerId: string | null, faith: string | null = null, portrait = true) => ({ style, partnerId, faith, portrait });
let id: string;
let partner: string;

beforeAll(async () => {
  const db = getDb();
  const { data: own } = await db.from("grave_records").select("id, person_id").eq("family_id", FAMILY).limit(1).execute();
  id = own![0].id;
  const { data: people } = await db.from("persons").select("id").eq("family_id", FAMILY).neq("id", own![0].person_id).limit(1).execute();
  partner = people![0].id;
  const { data: users } = await db.from("profiles").select("id").order("created_at").limit(1).execute();
  await db.from("families").insert({ id: other.family, name: "Other", slug: `other-${other.family}`, created_by: users![0].id }).execute();
  const { error } = await db.from("persons").insert({ id: other.person, family_id: other.family, full_name: "Stranger", gender: "male" }).execute();
  if (error) throw new Error(String(error));
});

afterAll(async () => {
  permissions.canEdit = true;
  await setTombDesign(id, design(null, null));
  await getDb().from("persons").delete().eq("id", other.person).execute();
  await getDb().from("families").delete().eq("id", other.family).execute();
});

it("keeps the partner only in a tomb for two", async () => {
  expect(await setTombDesign(id, design("double", partner))).toEqual({ ok: true });
  expect(await grave(id)).toMatchObject({ tomb_style: "double", partner_person_id: partner });
  expect(await setTombDesign(id, design("round", partner))).toEqual({ ok: true });
  expect(await grave(id)).toMatchObject({ tomb_style: "round", partner_person_id: null });
});

it("keeps the chosen sign and whether the photo is shown", async () => {
  expect(await setTombDesign(id, design("cross", null, "catholic", false))).toEqual({ ok: true });
  const read = async () => (await getDb().from("grave_records").select("tomb_faith, tomb_portrait").eq("id", id).maybeSingle()).data;
  expect(await read()).toEqual({ tomb_faith: "catholic", tomb_portrait: false });
  expect((await setTombDesign(id, design("cross", null, "jedi"))).ok).toBe(false);
  expect(await setTombDesign(id, design("cross", null))).toEqual({ ok: true });
  expect(await read()).toEqual({ tomb_faith: null, tomb_portrait: true });
});

it("refuses a stranger, the person themself, an unknown style and a reader", async () => {
  const before = await grave(id);
  expect((await setTombDesign(id, design("double", other.person))).ok).toBe(false);
  expect((await setTombDesign(id, design("double", before.person_id))).ok).toBe(false);
  expect((await setTombDesign(id, design("castle", null))).ok).toBe(false);
  permissions.canEdit = false;
  expect(await setTombDesign(id, design("slab", null))).toEqual({ ok: false, error: "forbidden" });
  expect(await grave(id)).toEqual(before);
});
