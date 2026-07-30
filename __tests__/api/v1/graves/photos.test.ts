import { makeRequest } from "../../../utils";

jest.mock("@/utils/api/auth", () => ({ verifyAuth: jest.fn() }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/utils/api/cors", () => ({ getCorsHeaders: jest.fn(() => ({})) }));

import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { GET, POST } from "@/app/api/v1/graves/[graveId]/photos/route";

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

function createDb(results: Array<{ data: unknown; error?: string }>) {
  let index = 0;
  const chains: Array<{ eq: jest.Mock }> = [];
  const from = jest.fn((_table?: string) => {
    const result = results[index++] ?? { data: null };
    const chain = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      delete: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue(result),
      maybeSingle: jest.fn().mockResolvedValue(result),
      execute: jest.fn().mockResolvedValue(result),
    };
    chains.push(chain);
    return chain;
  });
  return { from, chains };
}

function request() {
  return makeRequest("GET", "http://localhost:3000/api/v1/graves/grave-1/photos") as never;
}

function postRequest() {
  return makeRequest("POST", "http://localhost:3000/api/v1/graves/grave-1/photos", {
    storage_path: "graves/grave-1/photo.jpg",
  }) as never;
}

describe("GET /api/v1/graves/[graveId]/photos", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "user-1", userRole: "editor", familyId: "family-1" });
  });

  it("returns 401 without authentication", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: false });

    expect((await GET(request(), { params: Promise.resolve({ graveId: "grave-1" }) })).status).toBe(401);
  });

  it("returns 404 without revealing a grave in another family", async () => {
    const db = createDb([
      { data: { person_id: "person-1" } },
      { data: { branch_id: "branch-1" } },
      { data: { family_id: "family-2" } },
    ]);
    mockGetDb.mockReturnValue(db as never);

    expect((await GET(request(), { params: Promise.resolve({ graveId: "grave-1" }) })).status).toBe(404);
    expect(db.from.mock.calls.map(([table]) => table)).toEqual(["grave_records", "persons", "branches"]);
  });

  it("returns 404 to a family member without OCR photo access", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "user-1", userRole: "member", familyId: "family-1" });

    expect((await GET(request(), { params: Promise.resolve({ graveId: "grave-1" }) })).status).toBe(404);
    expect(mockGetDb).not.toHaveBeenCalled();
  });

  it.each(["admin", "editor"] as const)("lists photos for an authorized %s", async (userRole) => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "user-1", userRole, familyId: "family-1" });
    const db = createDb([
      { data: { person_id: "person-1" } },
      { data: { branch_id: "branch-1" } },
      { data: { family_id: "family-1" } },
      { data: [{ id: "photo-1", grave_id: "grave-1" }] },
    ]);
    mockGetDb.mockReturnValue(db as never);

    const response = await GET(request(), { params: Promise.resolve({ graveId: "grave-1" }) });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ photos: [{ id: "photo-1", grave_id: "grave-1" }] });
  });
});

describe("POST /api/v1/graves/[graveId]/photos", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "user-1", userRole: "editor", familyId: "family-1" });
  });

  it("returns 404 for a grave in another family before inserting a photo", async () => {
    const db = createDb([
      { data: { person_id: "person-1" } },
      { data: { branch_id: "branch-1" } },
      { data: { family_id: "family-2" } },
    ]);
    mockGetDb.mockReturnValue(db as never);

    const response = await POST(postRequest(), { params: Promise.resolve({ graveId: "grave-1" }) });

    expect(response.status).toBe(404);
    expect(db.from.mock.calls.map(([table]) => table)).toEqual(["grave_records", "persons", "branches"]);
  });

  it.each(["admin", "editor"] as const)("creates a photo for an authorized %s", async (userRole) => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "user-1", userRole, familyId: "family-1" });
    const db = createDb([
      { data: { person_id: "person-1" } },
      { data: { branch_id: "branch-1" } },
      { data: { family_id: "family-1" } },
      { data: { id: "photo-1", grave_id: "grave-1" } },
    ]);
    mockGetDb.mockReturnValue(db as never);

    const response = await POST(postRequest(), { params: Promise.resolve({ graveId: "grave-1" }) });

    expect(response.status).toBe(201);
    expect(db.from.mock.calls.map(([table]) => table)).toEqual(["grave_records", "persons", "branches", "grave_photos"]);
  });
});
