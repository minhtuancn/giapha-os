/** @jest-environment node */
import { readDesign } from "@/lib/graves/design";
import { randomUUID } from "crypto";
import { addGrave, arrangeGraves, type CemeteryInput, deleteCemetery, markPlot, placeGrave, saveCemetery, saveDesign } from "@/app/actions/cemeteries";
import { setTombDesign } from "@/app/actions/graves";
import { getDb } from "@/lib/db";

const mockFamily = randomUUID();
const other = randomUUID();
const permissions = { canEdit: true };

jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/utils/auth/queries", () => ({ getUser: async () => ({ id: "u" }) }));
jest.mock("@/utils/auth/family-access", () => ({
  getScopedDb: async () => jest.requireActual("@/lib/db").getDb(mockFamily),
  getActiveFamilyId: async () => mockFamily,
  getFamilyPermissions: async (family: string) => (family === mockFamily ? permissions : { canEdit: false }),
}));

const input = (values: Partial<CemeteryInput> = {}): CemeteryInput => ({
  name: "Đồng Sen", address: "", kind: "village", region: "north", managerName: "", managerPhone: "", description: "",
  lat: null, lng: null, area: null, boundary: [], rows: 2, columns: 4, ...values,
});
const [father, mother, son] = [randomUUID(), randomUUID(), randomUUID()];
const graves = { father: randomUUID(), mother: randomUUID(), son: randomUUID() };
const plots = async () => {
  const { data } = await getDb().from("grave_records").select("id, cemetery_id, cemetery_name, plot_row, plot_column").eq("family_id", mockFamily).execute();
  return Object.fromEntries(Object.entries(graves).map(([who, id]) => [who, data!.find((row) => row.id === id)!]));
};
const at = (row: { plot_row: number | null; plot_column: number | null }) => [row.plot_row, row.plot_column];
let id: string;
const must = async (query: Promise<{ error?: unknown }>) => {
  const { error } = await query;
  if (error) throw new Error(JSON.stringify(error));
};

beforeAll(async () => {
  const db = getDb();
  const { data: users } = await db.from("profiles").select("id").order("created_at").limit(1).execute();
  for (const family of [mockFamily, other]) await must(db.from("families").insert({ id: family, name: "Họ thử", slug: `ho-${family}`, created_by: users![0].id }).execute());
  await must(db.from("persons").insert([
    { id: father, family_id: mockFamily, full_name: "Cha", gender: "male", generation: 1, is_deceased: true },
    { id: mother, family_id: mockFamily, full_name: "Mẹ", gender: "female", generation: 1, is_deceased: true },
    { id: son, family_id: mockFamily, full_name: "Con", gender: "male", generation: 2, is_deceased: true },
  ]).execute());
  await must(db.from("grave_records").insert([
    { id: graves.father, person_id: father, family_id: mockFamily, cemetery_name: "Đồng Sen", tomb_style: "double", partner_person_id: mother },
    { id: graves.mother, person_id: mother, family_id: mockFamily, cemetery_name: "đồng  sen" },
    { id: graves.son, person_id: son, family_id: mockFamily, cemetery_name: "Đồng Sen" },
  ]).execute());
});

afterAll(async () => {
  permissions.canEdit = true;
  const db = getDb();
  for (const table of ["grave_records", "cemeteries", "persons"]) await db.from(table).delete().in("family_id", [mockFamily, other]).execute();
  await db.from("families").delete().in("id", [mockFamily, other]).execute();
});

it("takes in the graves that carry its name and measures the boundary", async () => {
  const boundary: Array<[number, number]> = [[20, 106], [20.001, 106], [20.001, 106.001], [20, 106.001]];
  const made = await saveCemetery(null, input({ boundary, area: 5 }));
  if (!made.ok) throw new Error(made.error);
  id = made.id;
  const { data } = await getDb().from("cemeteries").select("*").eq("id", id).maybeSingle();
  expect(data.area_m2).toBeGreaterThan(11000);
  expect(data.area_m2).toBeLessThan(12000);
  expect(data.boundary).toEqual(boundary);
  expect(await saveCemetery(null, input({ name: "ĐỒNG SEN" }))).toEqual({ ok: false, error: "duplicate" });
  expect(await saveCemetery(id, input({ name: "Đồng Sen Mới" }))).toMatchObject({ ok: true });
  expect(await plots()).toMatchObject({ mother: { cemetery_id: id, cemetery_name: "Đồng Sen Mới" }, son: { cemetery_id: id } });
});

it("takes in a grave without a cemetery, but none that has one", async () => {
  expect(await addGrave(id, graves.son)).toEqual({ ok: false, error: "failed" });
  await getDb().from("grave_records").update({ cemetery_id: null, cemetery_name: null }).eq("id", graves.son).execute();
  expect(await addGrave(id, graves.son)).toEqual({ ok: true });
  expect((await plots()).son).toMatchObject({ cemetery_id: id, cemetery_name: "Đồng Sen Mới" });
});

it("moves a couple together and refuses what is taken", async () => {
  expect(await markPlot(id, [1, 1], "taken")).toEqual({ ok: true });
  expect(await placeGrave(id, graves.father, [1, 1])).toEqual({ ok: false, error: "occupied" });
  expect(await placeGrave(id, graves.father, [1, 4])).toEqual({ ok: false, error: "occupied" });
  expect(await placeGrave(id, graves.mother, [1, 2])).toEqual({ ok: true });
  expect(at((await plots()).father)).toEqual([1, 2]);
  expect(await placeGrave(id, graves.son, [1, 3])).toEqual({ ok: false, error: "occupied" });
  expect(await markPlot(id, [1, 3], "taken")).toEqual({ ok: false, error: "occupied" });
  expect(await markPlot(id, [9, 9], "taken")).toEqual({ ok: false, error: "failed" });
});

it("arranges the rest, and frees places a smaller plan or a wider tomb does not have", async () => {
  expect(await arrangeGraves(id)).toEqual({ ok: true, placed: 1, left: 0 });
  expect(await placeGrave(id, graves.son, [2, 4])).toEqual({ ok: true });
  expect(await setTombDesign(graves.son, { style: "south_double", partnerId: null, faith: null, portrait: true })).toEqual({ ok: true });
  expect(at((await plots()).son)).toEqual([null, null]);
  expect(await saveCemetery(id, input({ name: "Đồng Sen Mới", rows: 1, columns: 2 }))).toMatchObject({ ok: true });
  expect(at((await plots()).father)).toEqual([null, null]);
});

it("keeps the design of the area and its empty tombs, each on its own", async () => {
  const design = readDesign({ facing: 165, altar: { style: "stele", heading: "Lăng họ Nguyễn" }, fence: { style: "balustrade", height: 0.45 } });
  const saved = async () => (await getDb().from("cemeteries").select("design, taken_plots").eq("id", id).maybeSingle()).data;
  expect(await markPlot(id, [1, 1], "built")).toEqual({ ok: true });
  expect((await saved()).taken_plots).not.toContainEqual([1, 1]);
  expect(await saveDesign(id, { ...design, built: [] })).toEqual({ ok: true });
  expect((await saved()).design).toMatchObject({ facing: 165, altar: { heading: "Lăng họ Nguyễn" }, fence: { height: 0.45 }, built: [[1, 1]] });
  expect(await markPlot(id, [1, 1], "taken")).toEqual({ ok: true });
  expect(await saved()).toMatchObject({ design: { facing: 165, built: [] }, taken_plots: [[1, 1]] });
  permissions.canEdit = false;
  expect(await saveDesign(id, design)).toEqual({ ok: false, error: "forbidden" });
  permissions.canEdit = true;
});

it("lets nobody else change it, and keeps the graves when it is deleted", async () => {
  const { data: foreign } = await getDb().from("cemeteries").insert({ name: "Khác", family_id: other }).select("id").single();
  expect(await deleteCemetery(foreign.id)).toEqual({ ok: false, error: "forbidden" });
  permissions.canEdit = false;
  expect(await saveCemetery(id, input())).toEqual({ ok: false, error: "forbidden" });
  expect(await deleteCemetery(id)).toEqual({ ok: false, error: "forbidden" });
  permissions.canEdit = true;
  expect(await deleteCemetery(id)).toEqual({ ok: true });
  expect((await plots()).son).toMatchObject({ cemetery_id: null, cemetery_name: "Đồng Sen Mới", plot_row: null });
});
