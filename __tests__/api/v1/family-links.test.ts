/** @jest-environment node */
import { NextRequest } from "next/server";

const link = { id: "l", source_family_id: "a", target_family_id: "b", connection_type: "same_person", source_person: { full_name: "Hoa" } };
const auth = { valid: true, userId: "u", userRole: "member", familyId: "b", familyIds: ["b"] as string[] };

jest.mock("@/utils/api/auth", () => ({ verifyAuth: async () => auth }));
jest.mock("@/lib/family/kin", () => ({ SAME_PERSON: "same_person" }));
jest.mock("@/lib/db", () => {
  const query: Record<string, unknown> = { execute: async () => ({ data: [link, { ...link, id: "m", connection_type: "marriage" }], error: null }) };
  for (const step of ["from", "select", "or", "order"]) query[step] = () => query;
  return { getDb: () => query };
});

import { GET } from "@/app/api/v1/federation/links/route";

const seen = async () => ((await (await GET(new NextRequest("http://localhost/api/v1/federation/links"))).json()) as { links: Array<{ id: string; outgoing: boolean }> }).links;

it("tells of a same-person link only to who belongs to both families", async () => {
  expect(await seen()).toMatchObject([{ id: "m", outgoing: false }]);
  auth.familyIds = ["a", "b"];
  auth.familyId = "a";
  expect(await seen()).toMatchObject([{ id: "l", outgoing: true }, { id: "m", outgoing: true }]);
});
