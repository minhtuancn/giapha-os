/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST } from "@/app/api/v1/persons/route";
import { getDb } from "@/lib/db";
import { randomUUID } from "crypto";

const FAMILY = "00000000-0000-0000-0000-000000000002"; // from the sample data

jest.mock("@/utils/api/auth", () => ({
  verifyAuth: jest.fn(async () => ({ valid: true, userId: "u", userRole: "editor", familyId: "00000000-0000-0000-0000-000000000002" })),
}));

const add = (body: object) =>
  POST(
    new NextRequest("http://localhost/api/v1/persons", {
      method: "POST",
      headers: { "x-family-id": FAMILY },
      body: JSON.stringify({ gender: "male", ...body }),
    }),
  );
const rows = async (table: string, column: string, value: string) =>
  (await getDb().from(table).select("*").eq(column, value).execute()).data ?? [];

const members = async () =>
  ((await getDb(FAMILY).from("persons").select("id").limit(3).execute()).data ?? []).map((p: { id: string }) => p.id);

it("links the parents and the spouse chosen in the form", async () => {
  const [father, mother, spouse] = await members();
  const res = await add({ full_name: "Linked", parent_ids: [father, mother], spouse_id: spouse });
  expect(res.status).toBe(201);
  const { person } = await res.json();
  const links = await rows("relationships", "person_b", person.id);
  expect(links.map((l: { person_a: string; type: string; family_id: string }) => [l.person_a, l.type, l.family_id])).toEqual(
    expect.arrayContaining([
      [father, "biological_child", FAMILY],
      [mother, "biological_child", FAMILY],
      [spouse, "marriage", FAMILY],
    ]),
  );
});

it("adds nobody when a relative is unknown, belongs to another family or is chosen twice", async () => {
  const [father] = await members();
  const other = "b0000000-0000-4000-8000-0000000000f1";
  await getDb().from("families").delete().eq("id", other).execute();
  await getDb().from("families").insert({ id: other, name: "Other", slug: "other-links", created_by: randomUUID(), status: "active" }).execute();
  const { data: stranger } = await getDb()
    .from("persons").insert({ full_name: "Stranger", gender: "male", family_id: other }).select("id").single();

  expect((await add({ full_name: "Refused", parent_ids: [stranger.id] })).status).toBe(404);
  expect((await add({ full_name: "Refused", parent_ids: [father], spouse_id: father })).status).toBe(400);
  expect((await add({ full_name: "Refused", parent_ids: "x" })).status).toBe(400);
  expect(await rows("persons", "full_name", "Refused")).toEqual([]);
});

it("adds a parent above a member, and no third one", async () => {
  const child = (await (await add({ full_name: "Child" })).json()).person;
  const father = (await (await add({ full_name: "Father", child_id: child.id })).json()).person;
  expect((await add({ full_name: "Mother", gender: "female", child_id: child.id, spouse_id: father.id })).status).toBe(201);
  const above = await rows("relationships", "person_b", child.id);
  expect(above.map((l: { type: string }) => l.type)).toEqual(["biological_child", "biological_child"]);
  const married = await rows("relationships", "person_a", father.id);
  expect(married.map((l: { type: string }) => l.type).sort()).toEqual(["biological_child", "marriage"]);

  expect((await add({ full_name: "Third", child_id: child.id })).status).toBe(409);
  expect(await rows("persons", "full_name", "Third")).toEqual([]);
});
