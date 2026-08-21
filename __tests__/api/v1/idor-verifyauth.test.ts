/**
 * Unit tests for verifyAuth tenant isolation (M1 IDOR fix).
 * Uses the REAL verifyAuth implementation with mocked DB/auth providers.
 */
import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getAuth } from "@/lib/auth";

jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/lib/auth", () => ({ getAuth: jest.fn() }));

const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockGetAuth = getAuth as jest.MockedFunction<typeof getAuth>;

function chain() {
  const execute = jest.fn().mockResolvedValue({ data: [], error: undefined });
  const c = {
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    single: jest.fn().mockResolvedValue({ data: { id: "user-A", role: "member", account_status: "active" }, error: undefined }),
    execute,
  };
  return { from: jest.fn(() => c), c, execute };
}

function makeReq(url: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(new URL(url), {
    method: "GET",
    headers: { authorization: "Bearer mock-token", ...headers },
  });
}

describe("verifyAuth — tenant isolation (real impl)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetAuth.mockImplementation((() => ({
      getUser: async () => ({ user: { id: "user-A" }, error: null }),
    })) as never);
  });

  it("rejects when x-family-id does not match any membership", async () => {
    const db = chain();
    db.c.execute.mockResolvedValueOnce({ data: [{ family_id: "family-A", role: "member" }], error: undefined });
    mockGetDb.mockReturnValue(db as never);

    const result = await verifyAuth(makeReq("http://localhost/api/test", { "x-family-id": "family-B" }));
    expect(result.valid).toBe(false);
    expect(result.error).toContain("Not a member");
  });

  it("accepts when x-family-id matches a membership", async () => {
    const db = chain();
    db.c.execute.mockResolvedValueOnce({ data: [{ family_id: "family-A", role: "member" }], error: undefined });
    mockGetDb.mockReturnValue(db as never);

    const result = await verifyAuth(makeReq("http://localhost/api/test", { "x-family-id": "family-A" }));
    expect(result.valid).toBe(true);
    expect(result.familyId).toBe("family-A");
  });

  it("resolves single membership when no header is present", async () => {
    const db = chain();
    db.c.execute.mockResolvedValueOnce({ data: [{ family_id: "family-A", role: "member" }], error: undefined });
    mockGetDb.mockReturnValue(db as never);

    const result = await verifyAuth(makeReq("http://localhost/api/me"));
    expect(result.valid).toBe(true);
    expect(result.familyId).toBe("family-A");
  });

  it("leaves familyId undefined for multi-family users without a header", async () => {
    const db = chain();
    db.c.execute.mockResolvedValueOnce({
      data: [
        { family_id: "family-A", role: "member" },
        { family_id: "family-B", role: "admin" },
      ],
      error: undefined,
    });
    mockGetDb.mockReturnValue(db as never);

    const result = await verifyAuth(makeReq("http://localhost/api/me"));
    expect(result.valid).toBe(true);
    expect(result.familyId).toBeUndefined();
    expect(result.familyIds).toEqual(["family-A", "family-B"]);
  });
});

describe("hasFamilyAccess", () => {
  it("grants access when the record family is the resolved family", () => {
    expect(hasFamilyAccess({ valid: true, familyId: "family-A" }, "family-A")).toBe(true);
    expect(hasFamilyAccess({ valid: true, familyId: "family-A" }, "family-B")).toBe(false);
  });

  it("falls back to the membership list for multi-family users", () => {
    const auth = { valid: true, familyIds: ["family-A", "family-B"] };
    expect(hasFamilyAccess(auth, "family-B")).toBe(true);
    expect(hasFamilyAccess(auth, "family-C")).toBe(false);
  });

  it("denies null/undefined family ids", () => {
    expect(hasFamilyAccess({ valid: true, familyId: "family-A" }, null)).toBe(false);
    expect(hasFamilyAccess({ valid: true }, undefined)).toBe(false);
  });
});
