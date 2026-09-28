import { makeMockDb, makeRequest } from "../../../utils";

jest.mock("@/utils/api/auth", () => ({
  requireFamilyContext: jest.fn(),
}));
jest.mock("@/lib/db", () => ({
  getDb: jest.fn(),
}));
jest.mock("@/utils/api/cors", () => ({
  getCorsHeaders: jest.fn(() => ({})),
}));

import { requireFamilyContext } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { PATCH } from "@/app/api/v1/persons/batch-update/route";

const mockRequireFamilyContext = requireFamilyContext as jest.MockedFunction<
  typeof requireFamilyContext
>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("PATCH /api/v1/persons/batch-update", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
  });

  it("rejects requests without a resolved family context before accessing the database", async () => {
    mockRequireFamilyContext.mockResolvedValue({
      error: {
        message: "Missing family context — use the family switcher or include x-family-id",
        status: 403,
      },
    });

    const request = makeRequest(
      "PATCH",
      "http://localhost:3000/api/v1/persons/batch-update",
      { updates: [{ id: "person-from-another-family", generation: 4 }] },
    );
    const response = await PATCH(request as any);

    expect(response.status).toBe(403);
    expect(mockGetDb).not.toHaveBeenCalled();
    expect(mockDb.from).not.toHaveBeenCalled();
  });

  it("rejects member roles before writing", async () => {
    mockRequireFamilyContext.mockResolvedValue({
      familyId: "family-1",
      auth: {
        valid: true,
        userId: "user-1",
        userRole: "member",
        profileRole: "member",
        familyId: "family-1",
        familyIds: ["family-1"],
      },
    });

    const request = makeRequest(
      "PATCH",
      "http://localhost:3000/api/v1/persons/batch-update",
      { updates: [{ id: "person-1", generation: 4 }] },
    );
    const response = await PATCH(request as any);

    expect(response.status).toBe(403);
    expect(mockDb.from).not.toHaveBeenCalled();
  });

  it("scopes database access to the resolved family and only updates lineage fields", async () => {
    mockRequireFamilyContext.mockResolvedValue({
      familyId: "family-1",
      auth: {
        valid: true,
        userId: "user-1",
        userRole: "editor",
        profileRole: "member",
        familyId: "family-1",
        familyIds: ["family-1", "family-2"],
      },
    });

    const request = makeRequest(
      "PATCH",
      "http://localhost:3000/api/v1/persons/batch-update",
      {
        updates: [
          {
            id: "person-1",
            generation: 4,
            birth_order: 2,
            full_name: "Must not be changed by this endpoint",
          },
        ],
      },
      { "x-family-id": "family-1" },
    );
    const response = await PATCH(request as any);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json).toMatchObject({ updated: 1, total: 1 });
    expect(mockGetDb).toHaveBeenCalledWith("family-1");
    expect(mockDb.from).toHaveBeenCalledWith("persons");
    expect(mockDb._chain.update).toHaveBeenCalledWith({
      generation: 4,
      birth_order: 2,
    });
  });

  it("rejects malformed generation (string) and negative birth_order before accessing the database", async () => {
    mockRequireFamilyContext.mockResolvedValue({
      familyId: "family-1",
      auth: {
        valid: true,
        userId: "user-1",
        userRole: "editor",
        profileRole: "member",
        familyId: "family-1",
        familyIds: ["family-1", "family-2"],
      },
    });

    const request = makeRequest(
      "PATCH",
      "http://localhost:3000/api/v1/persons/batch-update",
      {
        updates: [
          {
            id: "person-1",
            generation: "4",
            birth_order: -1,
          },
        ],
      },
      { "x-family-id": "family-1" },
    );
    const response = await PATCH(request as any);

    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.code).toBe("VALIDATION_ERROR");
    expect(mockGetDb).not.toHaveBeenCalled();
    expect(mockDb.from).not.toHaveBeenCalled();
  });

  it("rejects empty updates array before accessing the database", async () => {
    mockRequireFamilyContext.mockResolvedValue({
      familyId: "family-1",
      auth: {
        valid: true,
        userId: "user-1",
        userRole: "editor",
        profileRole: "member",
        familyId: "family-1",
        familyIds: ["family-1", "family-2"],
      },
    });

    const request = makeRequest(
      "PATCH",
      "http://localhost:3000/api/v1/persons/batch-update",
      { updates: [] },
      { "x-family-id": "family-1" },
    );
    const response = await PATCH(request as any);

    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.code).toBe("VALIDATION_ERROR");
    expect(mockGetDb).not.toHaveBeenCalled();
    expect(mockDb.from).not.toHaveBeenCalled();
  });

  it("accepts null generation and birth_order as valid lineage values", async () => {
    mockRequireFamilyContext.mockResolvedValue({
      familyId: "family-1",
      auth: {
        valid: true,
        userId: "user-1",
        userRole: "editor",
        profileRole: "member",
        familyId: "family-1",
        familyIds: ["family-1", "family-2"],
      },
    });

    const request = makeRequest(
      "PATCH",
      "http://localhost:3000/api/v1/persons/batch-update",
      {
        updates: [
          {
            id: "person-1",
            generation: null,
            birth_order: null,
          },
        ],
      },
      { "x-family-id": "family-1" },
    );
    const response = await PATCH(request as any);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json).toMatchObject({ updated: 1, total: 1 });
    expect(mockGetDb).toHaveBeenCalledWith("family-1");
    expect(mockDb._chain.update).toHaveBeenCalledWith({
      generation: null,
      birth_order: null,
    });
  });
});
