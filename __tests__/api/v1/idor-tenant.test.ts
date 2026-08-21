/**
 * Regression tests for record-level tenant isolation (M1 IDOR fix).
 * Route-level: persons/[id] GET must return 403 when the caller is not a
 * member of the person's family. verifyAuth itself is mocked here; its real
 * behavior is covered by idor-verifyauth.test.ts.
 */
import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { GET as GET_PERSON } from "@/app/api/v1/persons/[id]/route";
import { getDb } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { validateApiKey } from "@/utils/validateApiKey";

jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/lib/auth", () => ({ getAuth: jest.fn() }));
jest.mock("@/utils/api/cors", () => ({ getCorsHeaders: jest.fn(() => ({})) }));
jest.mock("@/utils/validateApiKey", () => ({ validateApiKey: jest.fn() }));
jest.mock("@/lib/storage", () => ({ getStorage: jest.fn() }));
jest.mock("@/utils/api/auth", () => ({
  verifyAuth: jest.fn(),
  hasFamilyAccess: jest.fn((auth: unknown, familyId: string | null | undefined) => {
    const a = auth as { familyId?: string; familyIds?: string[] };
    if (!familyId) return false;
    if (a.familyId) return a.familyId === familyId;
    return a.familyIds?.includes(familyId) ?? false;
  }),
  requireFamilyContext: jest.fn(),
}));

const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockGetAuth = getAuth as jest.MockedFunction<typeof getAuth>;
const mockValidateApiKey = validateApiKey as jest.MockedFunction<typeof validateApiKey>;
const mockCors = getCorsHeaders as jest.MockedFunction<typeof getCorsHeaders>;
const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;

function mockChain() {
  const execute = jest.fn().mockResolvedValue({ data: [], error: undefined });
  const chain = {
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    or: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    single: jest.fn().mockResolvedValue({ data: null, error: undefined }),
    maybeSingle: jest.fn().mockResolvedValue({ data: null, error: undefined }),
    execute,
  };
  return { from: jest.fn(() => chain), _chain: chain, _execute: execute };
}

function makeReq(url: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(new URL(url), {
    method: "GET",
    headers: { authorization: "Bearer mock-token", ...headers },
  });
}

describe("persons/[id] GET — record-level tenant check", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCors.mockReturnValue({});
    mockGetAuth.mockImplementation((() => ({ getUser: async () => ({ user: { id: "user-A" }, error: null }) })) as never);
    mockValidateApiKey.mockResolvedValue({ valid: false, error: "no key" });
  });

  it("returns 403 when the caller is not a member of the person's family", async () => {
    const db = mockChain();
    db._chain.single.mockResolvedValueOnce({
      data: { id: "person-1", family_id: "family-B", full_name: "X" },
      error: undefined,
    });
    mockGetDb.mockReturnValue(db as never);
    mockVerifyAuth.mockResolvedValue({
      valid: true,
      userId: "user-A",
      userRole: "member",
      profileRole: "member",
      familyId: "family-A",
      familyIds: ["family-A"],
    } as never);

    const res = await GET_PERSON(
      makeReq("http://localhost/api/v1/persons/person-1", { "x-family-id": "family-A" }),
      { params: Promise.resolve({ id: "person-1" }) },
    );
    expect(res.status).toBe(403);
  });

  it("returns 200 when the caller belongs to the person's family", async () => {
    const db = mockChain();
    db._chain.single.mockResolvedValueOnce({
      data: { id: "person-1", family_id: "family-A", full_name: "X" },
      error: undefined,
    });
    mockGetDb.mockReturnValue(db as never);
    mockVerifyAuth.mockResolvedValue({
      valid: true,
      userId: "user-A",
      userRole: "member",
      profileRole: "member",
      familyId: "family-A",
      familyIds: ["family-A"],
    } as never);

    const res = await GET_PERSON(
      makeReq("http://localhost/api/v1/persons/person-1", { "x-family-id": "family-A" }),
      { params: Promise.resolve({ id: "person-1" }) },
    );
    expect(res.status).toBe(200);
  });
});
