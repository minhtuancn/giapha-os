/** @jest-environment node */
import { importData } from "@/app/actions/data";
import { getModelMeta, toFieldName } from "@/lib/db/model-metadata";
import { getActiveFamilyDb } from "@/utils/auth/family-access";

jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/utils/auth/family-access", () => ({
  getFamilyPermissions: jest.fn(async () => ({ isAdmin: true })),
  getActiveFamilyId: jest.fn(async () => "family-1"),
  getActiveFamilyDb: jest.fn(),
}));

const ACCESSORS: Record<string, string> = {
  persons: "person",
  person_details_private: "personDetailsPrivate",
  relationships: "relationship",
  grave_records: "graveRecord",
  grave_events: "graveEvent",
  family_events: "familyEvent",
};

const A = "10000000-0000-4000-8000-000000000001";
const B = "10000000-0000-4000-8000-000000000002";
const GONE = "10000000-0000-4000-8000-000000000003";
const G = "20000000-0000-4000-8000-000000000001";

const payload = {
  version: "2.0",
  exported_at: "2026-01-01T00:00:00Z",
  persons: [
    { id: A, full_name: "Ông A", birth_year: null, birth_month: null, birth_day: null, death_year: null, death_month: null, death_day: null, gender: "male", phone_number: "0900", branch_id: "known" },
    { id: B, full_name: "Bà B", birth_year: null, birth_month: null, birth_day: null, death_year: null, death_month: null, death_day: null, gender: "female", branch_id: "deleted" },
  ],
  relationships: [{ id: "r", type: "marriage", person_a: A, person_b: B }],
  graves: [{ id: G, person_id: A, grave_status: "located", remains_status: "buried_whole" }],
  grave_events: [{ id: "e", grave_id: G, event_type: "burial" }],
  family_events: [{ id: "f", title: "Giỗ tổ", event_type: "gio_ho", event_date: "2026-02-01" }],
};

function mockDb(existing: Record<string, { id: string }[]>) {
  const written: Record<string, Record<string, unknown>[]> = {};
  const deleted: { table: string; filter: string; value: unknown }[] = [];
  const db: Record<string, unknown> = {
    from: (table: string) => {
      const write = (rows: Record<string, unknown>[]) => {
        written[table] = [...(written[table] ?? []), ...rows];
        return { execute: async () => ({ data: rows }) };
      };
      return {
        select: () => ({ execute: async () => ({ data: existing[table] ?? [] }) }),
        insert: write,
        upsert: write,
        delete: () =>
          Object.fromEntries(
            ["neq", "in"].map((filter) => [
              filter,
              (_column: string, value: unknown) => {
                deleted.push({ table, filter, value });
                return { execute: async () => ({ data: [] }) };
              },
            ]),
          ),
      };
    },
  };
  db.transaction = (run: (tx: unknown) => unknown) => run(db);
  (getActiveFamilyDb as jest.Mock).mockResolvedValue(db);
  return { written, deleted };
}

describe("importData", () => {
  it("writes only columns that exist in the schema", async () => {
    const { written } = mockDb({ branches: [{ id: "known" }] });
    expect(await importData(payload as never)).toMatchObject({ success: true });

    for (const [table, accessor] of Object.entries(ACCESSORS)) {
      const meta = getModelMeta(accessor)!;
      const fields = new Set(meta.fields.map((field) => field.name));
      expect(written[table]?.length).toBeGreaterThan(0);
      const unknown = Object.keys(written[table][0]).filter((column) => !fields.has(toFieldName(meta, column)));
      expect({ table, unknown }).toEqual({ table, unknown: [] });
    }
  });

  it("keeps people who are in the file, since deleting them would cascade to their photos", async () => {
    const { deleted } = mockDb({ persons: [{ id: A }, { id: GONE }] });
    await importData(payload as never);
    expect(deleted.filter(({ table }) => table === "persons")).toEqual([
      { table: "persons", filter: "in", value: [GONE] },
    ]);
  });

  it("stores private details apart and drops branches that no longer exist", async () => {
    const { written } = mockDb({ branches: [{ id: "known" }] });
    await importData(payload as never);
    expect(written.person_details_private).toEqual([
      { person_id: A, phone_number: "0900", occupation: null, current_residence: null },
    ]);
    expect(written.persons.map((person) => person.branch_id)).toEqual(["known", null]);
  });
});
