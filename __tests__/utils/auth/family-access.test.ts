import { makeMockDb } from "../../utils";

let selectedFamily: string | undefined;

jest.mock("react", () => ({ ...jest.requireActual("react"), cache: <T,>(fn: T) => fn }));
jest.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (selectedFamily ? { value: selectedFamily } : undefined) }),
}));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/utils/auth/queries", () => ({ getUser: jest.fn(), getProfile: jest.fn() }));

import { getDb } from "@/lib/db";
import { getActiveFamilyDb, getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";
import { getProfile, getUser } from "@/utils/auth/queries";

describe("family access", () => {
  let db: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    selectedFamily = undefined;
    db = makeMockDb();
    jest.mocked(getDb).mockReturnValue(db as never);
    jest.mocked(getUser).mockResolvedValue({ id: "u1", email: "a@example.com" });
    jest.mocked(getProfile).mockResolvedValue({ role: "member" });
    db._chain.execute.mockResolvedValue({
      data: [{ family_id: "f1", role: "owner" }, { family_id: "f2", role: "member" }],
      error: undefined,
    });
  });

  it("uses the selected family", async () => {
    selectedFamily = "f2";
    await expect(getActiveFamilyId()).resolves.toBe("f2");
  });

  it("does not honour a selected family the user is not in", async () => {
    selectedFamily = "someone-elses";
    await expect(getActiveFamilyId()).resolves.toBe("f1");
  });

  it("gives a user without a family a scope that matches nothing", async () => {
    db._chain.execute.mockResolvedValue({ data: [], error: undefined });
    await getActiveFamilyDb();
    expect(getDb).toHaveBeenLastCalledWith([]);
  });

  it("lets an owner manage only their own family", async () => {
    await expect(getFamilyPermissions("f1")).resolves.toEqual({ canView: true, canEdit: true, isAdmin: true });
    await expect(getFamilyPermissions("f2")).resolves.toEqual({ canView: true, canEdit: false, isAdmin: false });
  });

  it("gives a platform admin nothing in a family they are not in", async () => {
    jest.mocked(getProfile).mockResolvedValue({ role: "admin" });
    await expect(getFamilyPermissions("f3")).resolves.toEqual({ canView: false, canEdit: false, isAdmin: false });
  });
});
