/** @jest-environment node */
import { NextRequest } from "next/server";
import { DELETE, POST } from "@/app/api/v1/persons/[id]/photos/route";
import { getDb } from "@/lib/db";
import { verifyAuth } from "@/utils/api/auth";

jest.mock("@/utils/api/auth", () => ({ verifyAuth: jest.fn() }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/lib/storage", () => ({ getStorage: jest.fn() }));

const params = { params: Promise.resolve({ id: "p1" }) };
const ask = (method: string) => new NextRequest("http://localhost/api/v1/persons/p1/photos?photo_id=f1&photoId=f1", { method });
const as = (userRole: string) => jest.mocked(verifyAuth).mockResolvedValue({ valid: true, userId: "u1", userRole, familyId: "fam" } as never);

beforeEach(() => jest.clearAllMocks());

it("leaves the photos of a person to those who may edit", async () => {
  as("member");
  expect((await DELETE(ask("DELETE"), params)).status).toBe(403);
  expect((await POST(ask("POST"), params)).status).toBe(403);
  expect(getDb).not.toHaveBeenCalled();
});

it("deletes a photo of this person only", async () => {
  as("editor");
  const chain: Record<string, jest.Mock> = { single: jest.fn().mockResolvedValue({ data: null }) };
  for (const name of ["from", "select", "eq"]) chain[name] = jest.fn(() => chain);
  jest.mocked(getDb).mockReturnValue(chain as never);
  expect((await DELETE(ask("DELETE"), params)).status).toBe(404);
  expect(chain.eq).toHaveBeenCalledWith("person_id", "p1");
});
