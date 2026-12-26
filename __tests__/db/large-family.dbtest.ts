/** @jest-environment node */
import { randomUUID } from "crypto";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/v1/persons/route";
import { getDb } from "@/lib/db";

const FAMILY = "c0000000-0000-4000-8000-0000000000c1";

jest.mock("@/utils/api/auth", () => ({
  verifyAuth: jest.fn(async () => ({ valid: true, userId: "u", userRole: "member", familyId: "c0000000-0000-4000-8000-0000000000c1" })),
}));

const list = async (query: string) => {
  const res = await GET(new NextRequest(`http://localhost/api/v1/persons?${query}`));
  expect(res.status).toBe(200);
  // The same URL serves whichever family is selected, so it must not be reused.
  expect(res.headers.get("cache-control")).toContain("no-cache");
  return res.json();
};

beforeAll(async () => {
  await getDb().from("persons").delete().eq("family_id", FAMILY).execute();
  await getDb().from("families").delete().eq("id", FAMILY).execute();
  await getDb().from("families").insert({ id: FAMILY, name: "Large", slug: FAMILY, created_by: randomUUID(), status: "active" }).execute();
  const people = Array.from({ length: 450 }, (_, i) => ({
    full_name: `Person ${i}`,
    gender: "male",
    family_id: FAMILY,
    birth_year: i % 3 ? 1900 + (i % 100) : null, // equal and unknown years
  }));
  const { error } = await getDb().from("persons").insert(people).execute();
  if (error) throw new Error(error);
});

afterAll(() => getDb().from("persons").delete().eq("family_id", FAMILY).execute());

it("gives the tree every member of a family of 450", async () => {
  const { persons, pagination } = await list("limit=10000&order_by=birth_year&order_direction=asc");
  expect(persons).toHaveLength(450);
  expect(pagination).toEqual({ hasMore: false, nextCursor: null });
});

it("pages through them without repeating or skipping anyone", async () => {
  const seen: string[] = [];
  let cursor: string | null = "";
  while (cursor !== null) {
    const { persons, pagination } = await list(`limit=100&order_by=birth_year&cursor=${encodeURIComponent(cursor)}`);
    seen.push(...persons.map((p: { id: string }) => p.id));
    cursor = pagination.nextCursor;
  }
  expect(seen).toHaveLength(450);
  expect(new Set(seen).size).toBe(450);
});
