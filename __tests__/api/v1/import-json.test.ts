/**
 * Tests for POST /api/v1/import/json
 * B3: JSON Round-Trip Import
 *
 * Covers:
 * - Authentication / role guards
 * - Dry-run mode: ?dryRun=true → returns conflict preview without writing
 * - Import mode: ?mode=skip|overwrite|duplicate → actual insert
 * - Schema validation
 */

import { makeRequest, makeMockDb } from "../../utils";

jest.mock("@/utils/api/auth", () => ({
  verifyAuth: jest.fn(),
}));
jest.mock("@/lib/db", () => ({
  getDb: jest.fn(),
}));
jest.mock("@/utils/api/cors", () => ({
  getCorsHeaders: jest.fn(() => ({})),
}));

import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { POST } from "@/app/api/v1/import/json/route";

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("POST /api/v1/import/json", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
  });

  // ── Auth guards ─────────────────────────────────────────────────────────────

  it("returns 401 when not authenticated", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: false });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/import/json", {
      persons: [],
      relationships: [],
    });
    const res = await POST(req as any);
    expect(res.status).toBe(401);
  });

  it("returns 403 for member role", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", userRole: "member" });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/import/json", {
      persons: [],
      relationships: [],
    });
    const res = await POST(req as any);
    expect(res.status).toBe(403);
  });

  it("allows admin role", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "a1", userRole: "admin", familyId: "family-1" });
    (mockDb.from as jest.Mock).mockImplementation((table: string) => {
      if (table === "branches") {
        return { select: () => ({ eq: () => ({ execute: () => ({ data: [{ id: "branch-1" }], error: null }) }) }) };
      }
      if (table === "persons") {
        return { select: () => ({ in: () => ({ execute: () => ({ data: [], error: null }) }), execute: () => ({ data: [], error: null }) }) };
      }
      return {};
    });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/import/json?dryRun=true", {
      persons: [],
      relationships: [],
    });
    const res = await POST(req as any);
    expect(res.status).toBe(200);
  });

  it("allows editor role", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "e1", userRole: "editor", familyId: "family-1" });
    (mockDb.from as jest.Mock).mockImplementation((table: string) => {
      if (table === "branches") {
        return { select: () => ({ eq: () => ({ execute: () => ({ data: [{ id: "branch-1" }], error: null }) }) }) };
      }
      if (table === "persons") {
        return { select: () => ({ in: () => ({ execute: () => ({ data: [], error: null }) }), execute: () => ({ data: [], error: null }) }) };
      }
      return {};
    });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/import/json?dryRun=true", {
      persons: [],
      relationships: [],
    });
    const res = await POST(req as any);
    expect(res.status).toBe(200);
  });

  // ── Dry-run mode ───────────────────────────────────────────────────────────

  it("dry-run returns preview with statistics", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "a1", userRole: "admin", familyId: "family-1" });
    (mockDb.from as jest.Mock).mockImplementation((table: string) => {
      if (table === "branches") {
        return { select: () => ({ eq: () => ({ execute: () => ({ data: [{ id: "branch-1" }], error: null }) }) }) };
      }
      if (table === "persons") {
        return { select: () => ({ in: () => ({ execute: () => ({ data: [], error: null }) }), execute: () => ({ data: [], error: null }) }) };
      }
      return {};
    });

    const payload = {
      persons: [
        { id: "p1", full_name: "Nguyễn Văn A", gender: "male", branch_id: "branch-1", birth_year: 1950 },
        { id: "p2", full_name: "Nguyễn Văn B", gender: "male", branch_id: "branch-1", birth_year: 1980 },
      ],
      relationships: [
        { person_a_id: "p1", person_b_id: "p2", type: "biological_child" },
      ],
    };

    const req = makeRequest("POST", "http://localhost:3000/api/v1/import/json?dryRun=true", payload);
    const res = await POST(req as any);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.statistics).toBeDefined();
    expect(json.statistics.totalPersons).toBe(2);
    expect(json.statistics.totalRelationships).toBe(1);
    expect(json.statistics.conflicts).toBe(0);
    expect(json.statistics.newPersons).toBe(2);
    expect(Array.isArray(json.conflicts)).toBe(true);
    expect(Array.isArray(json.idMappings)).toBe(true);
  });

  it("dry-run detects conflicts when person already exists", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "a1", userRole: "admin", familyId: "family-1" });
    (mockDb.from as jest.Mock).mockImplementation((table: string) => {
      if (table === "branches") {
        return { select: () => ({ eq: () => ({ execute: () => ({ data: [{ id: "branch-1" }], error: null }) }) }) };
      }
      if (table === "persons") {
        const result = {
          data: [
            {
              id: "existing-uuid",
              full_name: "Nguyễn Văn A",
              gender: "male", branch_id: "branch-1",
              birth_year: 1950,
              generation: 1,
            },
          ],
          error: null,
        };
        return { select: () => ({ in: () => ({ execute: () => result }) }) };
      }
      return {};
    });

    const payload = {
      persons: [
        { id: "existing-uuid", full_name: "Nguyễn Văn A", gender: "male", branch_id: "branch-1", birth_year: 1950 },
      ],
      relationships: [],
    };

    const req = makeRequest("POST", "http://localhost:3000/api/v1/import/json?dryRun=true", payload);
    const res = await POST(req as any);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.statistics.conflicts).toBe(1);
    expect(json.conflicts).toHaveLength(1);
    expect(json.conflicts[0].originalId).toBe("existing-uuid");
    expect(json.statistics.newPersons).toBe(0);
  });

  // ── Schema validation ───────────────────────────────────────────────────────

  it("returns 400 when persons is not an array", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "a1", userRole: "admin", familyId: "family-1" });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/import/json", {
      persons: "not an array",
      relationships: [],
    });
    const res = await POST(req as any);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toContain("persons array is required");
  });

  it("returns 400 for invalid JSON payload", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "a1", userRole: "admin", familyId: "family-1" });

    const badReq = new Request("http://localhost:3000/api/v1/import/json", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "not valid json{",
    });

    const res = await POST(badReq as any);
    expect(res.status).toBe(400);
  });

  // ── Import mode: skip ───────────────────────────────────────────────────────

  it("skip mode: new persons are inserted, existing ones are mapped", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "a1", userRole: "admin", familyId: "family-1" });

    const insertCalls: unknown[] = [];
    (mockDb.from as jest.Mock).mockImplementation((table: string) => {
      if (table === "branches") {
        return { select: () => ({ eq: () => ({ execute: () => ({ data: [{ id: "branch-1" }], error: null }) }) }) };
      }
      if (table === "persons") {
        return {
          select: () => ({ in: () => ({ execute: () => ({ data: [], error: null }) }), execute: () => ({ data: [], error: null }) }),
          insert: (data: unknown) => {
            insertCalls.push(data);
            return {
              select: () => ({
                execute: () => ({
                  data: [{ id: `new_id_${insertCalls.length}` }],
                  error: null,
                }),
              }),
            };
          },
        };
      }
      if (table === "relationships") {
        return {
          insert: () => ({ execute: () => ({ error: null }) }),
        };
      }
      return {};
    });

    const payload = {
      persons: [
        { full_name: "New Person", gender: "male", branch_id: "branch-1" },
        { full_name: "Another", gender: "female", branch_id: "branch-1" },
      ],
      relationships: [],
    };

    const req = makeRequest("POST", "http://localhost:3000/api/v1/import/json?mode=skip", payload);
    const res = await POST(req as any);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.personsImported).toBe(2);
    expect(insertCalls).toHaveLength(2);
    expect(insertCalls[0]).toMatchObject({ full_name: "New Person", gender: "male", branch_id: "branch-1" });
  });

  // ── Import mode: overwrite ──────────────────────────────────────────────────

  it("overwrite mode: calls update on existing persons", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "a1", userRole: "admin", familyId: "family-1" });

    const updateCalls: unknown[] = [];
    (mockDb.from as jest.Mock).mockImplementation((table: string) => {
      if (table === "branches") {
        return { select: () => ({ eq: () => ({ execute: () => ({ data: [{ id: "branch-1" }], error: null }) }) }) };
      }
      if (table === "persons") {
        return {
          select: () => ({
            in: () => ({ execute: () => ({
              data: [{ id: "existing-id", full_name: "Old Name", gender: "male", branch_id: "branch-1", birth_year: 1950, generation: 1 }],
              error: null,
            }) }),
          }),
          update: (data: unknown) => {
            updateCalls.push(data);
            return {
              eq: () => ({ execute: () => ({ error: null }) }),
            };
          },
          insert: () => ({
            select: () => ({
              execute: () => ({ data: [{ id: `new_${Math.random()}` }], error: null }),
            }),
          }),
        };
      }
      if (table === "relationships") {
        return { insert: () => ({ execute: () => ({ error: null }) }) };
      }
      return {};
    });

    const payload = {
      persons: [
        { id: "existing-id", full_name: "Updated Name", gender: "male", branch_id: "branch-1", birth_year: 1950 },
      ],
      relationships: [],
    };

    const req = makeRequest("POST", "http://localhost:3000/api/v1/import/json?mode=overwrite", payload);
    const res = await POST(req as any);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.personsImported).toBe(1);
    expect(updateCalls).toHaveLength(1);
    expect(updateCalls[0]).toMatchObject({ full_name: "Updated Name" });
  });

  // ── Import mode: duplicate ──────────────────────────────────────────────────

  it("duplicate mode: always inserts even for matching persons", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "a1", userRole: "admin", familyId: "family-1" });

    let insertCount = 0;
    (mockDb.from as jest.Mock).mockImplementation((table: string) => {
      if (table === "branches") {
        return { select: () => ({ eq: () => ({ execute: () => ({ data: [{ id: "branch-1" }], error: null }) }) }) };
      }
      if (table === "persons") {
        return {
          select: () => ({
            in: () => ({ execute: () => ({
              data: [{ id: "existing-id", full_name: "Same", gender: "male", branch_id: "branch-1", generation: 1 }],
              error: null,
            }) }),
          }),
          insert: () => ({
            select: () => ({
              execute: () => {
                insertCount++;
                return { data: [{ id: `dup_${insertCount}` }], error: null };
              },
            }),
          }),
        };
      }
      if (table === "relationships") {
        return { insert: () => ({ execute: () => ({ error: null }) }) };
      }
      return {};
    });

    const payload = {
      persons: [{ id: "existing-id", full_name: "Same", gender: "male", branch_id: "branch-1" }],
      relationships: [],
    };

    const req = makeRequest("POST", "http://localhost:3000/api/v1/import/json?mode=duplicate", payload);
    const res = await POST(req as any);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.personsImported).toBe(1);
    expect(insertCount).toBe(1);
  });

  it("rejects an editor without an active family context", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "e1", userRole: "editor" });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/import/json", {
      persons: [],
      relationships: [],
    });
    const res = await POST(req as any);

    expect(res.status).toBe(403);
  });

  it("imports only into branches owned by the active family and remaps relationship IDs", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "a1", userRole: "admin", familyId: "family-1" });
    const personInserts: unknown[] = [];
    const relationshipInserts: unknown[] = [];

    (mockDb.from as jest.Mock).mockImplementation((table: string) => {
      if (table === "branches") {
        return {
          select: () => ({ eq: () => ({ execute: () => ({ data: [{ id: "branch-1" }], error: null }) }) }),
        };
      }
      if (table === "branches") {
        return { select: () => ({ eq: () => ({ execute: () => ({ data: [{ id: "branch-1" }], error: null }) }) }) };
      }
      if (table === "persons") {
        return {
          select: () => ({ in: () => ({ execute: () => ({ data: [], error: null }) }) }),
          insert: (data: unknown) => {
            personInserts.push(data);
            return { select: () => ({ execute: () => ({ data: [{ id: `new-${personInserts.length}` }], error: null }) }) };
          },
        };
      }
      if (table === "relationships") {
        return {
          insert: (data: unknown) => {
            relationshipInserts.push(data);
            return { execute: () => ({ error: null }) };
          },
        };
      }
      return {};
    });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/import/json?mode=skip", {
      persons: [
        { id: "old-a", full_name: "A", gender: "male", branch_id: "branch-1" },
        { id: "old-b", full_name: "B", gender: "female", branch_id: "branch-1" },
      ],
      relationships: [{ person_a_id: "old-a", person_b_id: "old-b", type: "marriage" }],
    });
    const res = await POST(req as any);

    expect(res.status).toBe(200);
    expect(personInserts).toHaveLength(2);
    expect(relationshipInserts).toEqual([{ person_a: "new-1", person_b: "new-2", type: "marriage" }]);
  });

  it("rejects imports that reference a branch outside the active family", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "a1", userRole: "admin", familyId: "family-1" });
    (mockDb.from as jest.Mock).mockImplementation((table: string) => {
      if (table === "branches") {
        return {
          select: () => ({ eq: () => ({ execute: () => ({ data: [{ id: "branch-1" }], error: null }) }) }),
        };
      }
      return {};
    });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/import/json?dryRun=true", {
      persons: [{ id: "p1", full_name: "A", gender: "male", branch_id: "foreign-branch" }],
      relationships: [],
    });
    const res = await POST(req as any);

    expect(res.status).toBe(400);
  });

  // ── v1.x export compatibility ─────────────────────────────────────────────

  it("handles v1.x export format (no ids, uses name+birthYear matching)", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "a1", userRole: "admin", familyId: "family-1" });

    const insertCalls: unknown[] = [];
    (mockDb.from as jest.Mock).mockImplementation((table: string) => {
      if (table === "branches") {
        return { select: () => ({ eq: () => ({ execute: () => ({ data: [{ id: "branch-1" }], error: null }) }) }) };
      }
      if (table === "persons") {
        return {
          select: () => ({
            in: () => ({ execute: () => ({
              data: [{ id: "matched-id", full_name: "nguyễn văn a", birth_year: 1950, gender: "male", branch_id: "branch-1", generation: 1 }],
              error: null,
            }) }),
          }),
          insert: (data: unknown) => {
            insertCalls.push(data);
            return {
              select: () => ({
                execute: () => ({ data: [{ id: `new_${insertCalls.length}` }], error: null }),
              }),
            };
          },
        };
      }
      if (table === "relationships") {
        return { insert: () => ({ execute: () => ({ error: null }) }) };
      }
      return {};
    });

    // v1.x export format: no `id` field, uses birth_order_int / generation_int
    const payload = {
      persons: [
        {
          full_name: "Nguyễn Văn A",
          gender: "male", branch_id: "branch-1",
          birth_year: 1950,
          generation_int: 1,
          birth_order_int: 1,
        },
      ],
      relationships: [],
    };

    const req = makeRequest("POST", "http://localhost:3000/api/v1/import/json?mode=skip", payload);
    const res = await POST(req as any);
    expect(res.status).toBe(200);

    const json = await res.json();
    // Matched by name+birthYear, so it was skipped (mode=skip)
    expect(json.personsImported).toBe(0);
    expect(insertCalls).toHaveLength(0);
  });

  it("maps v1.x birth_order_int to birth_order without changing birth_year", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "a1", userRole: "admin", familyId: "family-1" });
    const inserts: unknown[] = [];
    (mockDb.from as jest.Mock).mockImplementation((table: string) => {
      if (table === "branches") {
        return { select: () => ({ eq: () => ({ execute: () => ({ data: [{ id: "branch-1" }], error: null }) }) }) };
      }
      if (table === "persons") {
        return {
          select: () => ({ in: () => ({ execute: () => ({ data: [], error: null }) }) }),
          insert: (data: unknown) => {
            inserts.push(data);
            return { select: () => ({ execute: () => ({ data: [{ id: "new-id" }], error: null }) }) };
          },
        };
      }
      if (table === "relationships") return { insert: () => ({ execute: () => ({ error: null }) }) };
      return {};
    });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/import/json?mode=skip", {
      persons: [{ full_name: "V1 Person", gender: "male", branch_id: "branch-1", birth_year: 1950, birth_order_int: 3 }],
      relationships: [],
    });
    const res = await POST(req as any);

    expect(res.status).toBe(200);
    expect(inserts[0]).toMatchObject({ birth_year: 1950, birth_order: 3 });
  });
});