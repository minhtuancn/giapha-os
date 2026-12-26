import { makeMockDb } from "../../utils";

jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));

import { getDb } from "@/lib/db";
import { maskPublicPerson, resolvePublicShare } from "@/lib/family/public-share";

const legacySettings = [
  { setting_key: "public_share_enabled", setting_value: "true" },
  { setting_key: "public_share_token", setting_value: "legacy" },
];

describe("resolvePublicShare", () => {
  let db: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    db = makeMockDb();
    jest.mocked(getDb).mockReturnValue(db as never);
    db._chain.maybeSingle.mockResolvedValue({ data: null, error: undefined });
  });

  const withLegacyToken = (families: { id: string }[]) =>
    db._chain.execute
      .mockResolvedValueOnce({ data: families, error: undefined })
      .mockResolvedValueOnce({ data: legacySettings, error: undefined })
      .mockResolvedValueOnce({ data: families, error: undefined })
      .mockResolvedValueOnce({ data: legacySettings, error: undefined });

  it("opens the family that owns the token", async () => {
    db._chain.maybeSingle.mockResolvedValue({ data: { family_id: "f1" }, error: undefined });
    await expect(resolvePublicShare("token")).resolves.toBe("f1");
    expect(db._chain.eq).toHaveBeenCalledWith("share_enabled", true);
  });

  it("honours a deployment-wide token while there is one family", async () => {
    withLegacyToken([{ id: "f1" }]);
    await expect(resolvePublicShare("legacy")).resolves.toBe("f1");
  });

  it("refuses a deployment-wide token once it would expose several families", async () => {
    withLegacyToken([{ id: "f1" }, { id: "f2" }]);
    await expect(resolvePublicShare("legacy")).resolves.toBeNull();
  });

  it("refuses an empty token", async () => {
    await expect(resolvePublicShare("")).resolves.toBeNull();
  });
});

describe("maskPublicPerson", () => {
  it("hides the name and photo of a living person only", () => {
    const person = { full_name: "Nguyễn Văn An", avatar_url: "a.jpg", is_deceased: false };
    const masked = maskPublicPerson(person);
    expect(masked.full_name).not.toContain("Văn An");
    expect(masked.avatar_url).toBeNull();
    expect(maskPublicPerson({ ...person, is_deceased: true })).toEqual({ ...person, is_deceased: true });
  });
});
