/** @jest-environment node */
const rows = new Map<string, string>();
jest.mock("@/lib/db", () => ({
  getDb: () => ({
    from: () => ({
      select: () => ({ in: (_: string, keys: string[]) => ({ execute: async () => ({ data: keys.filter((key) => rows.has(key)).map((key) => ({ setting_key: key, setting_value: rows.get(key) })), error: null }) }) }),
    }),
  }),
}));
type Write = { create: { setting_key: string; setting_value: string } };
let fails = false;
jest.mock("@/lib/db/prisma-client", () => ({
  prisma: {
    familySettings: { upsert: (write: Write) => write.create },
    $transaction: async (writes: Write["create"][]) => {
      if (fails) throw new Error("no connection");
      for (const { setting_key, setting_value } of writes) rows.set(setting_key, setting_value);
    },
  },
}));
import { getModel, saveModel, viewModel } from "@/lib/assistant/platform";

const before = { ...process.env };
beforeEach(() => {
  rows.clear();
  process.env = { ...before, JWT_SECRET: "x".repeat(64), LOCAL_AI_URL: "http://server:1/v1", LOCAL_AI_KEY: "from-server", LOCAL_AI_MODEL: "small" };
});
afterAll(() => {
  process.env = before;
});

it("uses the server's settings until something is entered in the app", async () => {
  expect(await getModel("local")).toEqual({ baseUrl: "http://server:1/v1", apiKey: "from-server", model: "small" });
  expect(await getModel("platform")).toBeNull();
  expect(await saveModel("local", { baseUrl: "http://server:1/v1/", model: "big", apiKey: "typed-secret" })).toBeNull();
  expect(await getModel("local")).toEqual({ baseUrl: "http://server:1/v1", apiKey: "typed-secret", model: "big" });
});

it("stores no readable key and shows only its end", async () => {
  await saveModel("platform", { baseUrl: "https://api.openai.com/v1", model: "m", apiKey: "sk-test-1234" });
  expect([...rows.values()].join()).not.toContain("sk-test");
  expect((await getModel("platform"))?.apiKey).toBe("sk-test-1234");
  expect(await viewModel("platform")).toEqual({ baseUrl: "https://api.openai.com/v1", model: "m", keyHint: "....1234", removable: true });
});

it("sends no key to an address it was not given for", async () => {
  expect(await saveModel("local", { baseUrl: "http://other:1/v1", model: "" })).toBeNull();
  expect((await getModel("local"))?.apiKey).toBe("");
  await saveModel("local", { baseUrl: "http://other:1/v1", model: "", apiKey: "secret" });
  expect(await saveModel("local", { baseUrl: "http://third:1/v1", model: "" })).toBe("key_needed");
  expect((await getModel("local"))?.baseUrl).toBe("http://other:1/v1");
});

it("saves the address and its key together or not at all", async () => {
  await saveModel("local", { baseUrl: "http://other:1/v1", model: "", apiKey: "secret" });
  fails = true;
  await expect(saveModel("local", { baseUrl: "http://third:1/v1", model: "", apiKey: "new" })).rejects.toThrow();
  fails = false;
  expect(await getModel("local")).toMatchObject({ baseUrl: "http://other:1/v1", apiKey: "secret" });
});

it("reads keys saved before they were encrypted, and survives a changed secret", async () => {
  rows.set("platform_ai_api_key", "sk-old");
  expect((await getModel("platform"))?.apiKey).toBe("sk-old");
  await saveModel("platform", { baseUrl: "https://api.openai.com/v1", model: "", apiKey: "sk-new" });
  process.env.JWT_SECRET = "y".repeat(64);
  const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
  expect(await getModel("platform")).toBeNull();
  expect(error).toHaveBeenCalled();
});

it.each(["", "server:1", "file:///etc/passwd"])("refuses the address %p", async (baseUrl) => {
  expect(await saveModel("local", { baseUrl, model: "" })).toBe("bad_address");
});
