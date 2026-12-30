const store = new Map<string, string>();
jest.mock("@/lib/redis/client", () => ({
  getRedis: () => ({
    set: async (key: string, value: string) => void store.set(key, value),
    mget: async (...keys: string[]) => keys.map((key) => store.get(key) ?? null),
  }),
}));

import { isRevoked, revokeAllTokens } from "@/lib/auth/revocation";

describe("ending every token", () => {
  beforeEach(() => store.clear());
  afterEach(() => jest.useRealTimers());

  it("tells tokens of one and the same second apart", async () => {
    jest.useFakeTimers({ now: 1_800_000_000_400 });
    const before = { iat: 1_800_000_000, at: 1_800_000_000_100 };
    await revokeAllTokens("u");
    const after = { iat: 1_800_000_000, at: 1_800_000_000_500 };
    expect(await isRevoked("u", "old", before)).toBe(true);
    expect(await isRevoked("u", "new", after)).toBe(false);
    // The one handed out at once, as when a password was changed.
    expect(await isRevoked("u", "at once", { iat: 1_800_000_000, at: 1_800_000_000_400 })).toBe(false);
  });

  it("ends tokens from before the exact time was written in them", async () => {
    jest.useFakeTimers({ now: 1_800_000_000_400 });
    await revokeAllTokens("u");
    expect(await isRevoked("u", "old", { iat: 1_800_000_000 })).toBe(true);
    expect(await isRevoked("u", "next", { iat: 1_800_000_001 })).toBe(false);
    expect(await isRevoked("other", "old", { iat: 1_700_000_000 })).toBe(false);
  });
});
