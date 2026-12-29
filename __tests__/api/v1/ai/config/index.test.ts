/** @jest-environment node */
import { makeMockDb, makeRequest } from "../../../../utils";

jest.mock("@/utils/api/auth", () => ({ verifyAuth: jest.fn() }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/lib/db/prisma-client", () => ({ prisma: {} }));
jest.mock("@/utils/encryption", () => ({
  ...jest.requireActual("@/utils/encryption"),
  encrypt: (plain: string) => `encrypted-${plain}`,
  decrypt: (stored: string) => stored.replace("encrypted-", ""),
}));

import { DELETE, GET, PUT } from "@/app/api/v1/ai/config/route";
import { POST } from "@/app/api/v1/ai/config/test/route";
import { getDb } from "@/lib/db";
import { verifyAuth } from "@/utils/api/auth";

const URL = "http://localhost:3000/api/v1/ai/config";
const saved = { model: "gpt-4o-mini", base_url: "https://api.openai.com/v1", api_key_encrypted: "encrypted-sk-old", api_key_hint: "....-old", is_active: true };
const put = (body: object) => PUT(makeRequest("PUT", URL, body as never) as never);
let db: ReturnType<typeof makeMockDb>;

beforeEach(() => {
  db = makeMockDb();
  jest.mocked(getDb).mockReturnValue(db as never);
  jest.mocked(verifyAuth).mockResolvedValue({ valid: true, userId: "u1", userRole: "admin", familyId: "family-1" });
});
const stored = (row: object | null) => db._chain.maybeSingle.mockResolvedValue({ data: row, error: undefined } as never);

describe("who may see and change it", () => {
  const calls = { GET: () => GET(makeRequest("GET", URL) as never), PUT: () => put({}), DELETE: () => DELETE(makeRequest("DELETE", URL) as never), test: () => POST(makeRequest("POST", `${URL}/test`) as never) };
  it.each(Object.entries(calls))("%s is for the admin of the family", async (_name, call) => {
    jest.mocked(verifyAuth).mockResolvedValue({ valid: false });
    expect((await call()).status).toBe(401);
    jest.mocked(verifyAuth).mockResolvedValue({ valid: true, userId: "u1", userRole: "editor", familyId: "family-1" });
    expect((await call()).status).toBe(403);
  });
});

it("shows of the key only its end", async () => {
  stored(saved);
  const text = await (await GET(makeRequest("GET", URL) as never)).text();
  expect(JSON.parse(text)).toMatchObject({ baseUrl: saved.base_url, model: saved.model, keyHint: "....-old", enabled: true });
  expect(text).not.toContain("sk-old");
  expect(getDb).toHaveBeenCalledWith("family-1");
});

it("stores a first key encrypted", async () => {
  stored(null);
  expect((await put({ provider: "openai", model: "gpt-4o-mini", api_key: "sk-test1234" })).status).toBe(200);
  expect(db._chain.insert).toHaveBeenCalledWith(expect.objectContaining({ family_id: "family-1", base_url: "https://api.openai.com/v1", api_key_encrypted: "encrypted-sk-test1234", api_key_hint: "....1234" }));
});

it("keeps the key when only the model changes", async () => {
  stored(saved);
  expect((await put({ provider: "openai", model: "gpt-4o" })).status).toBe(200);
  expect(db._chain.update.mock.calls[0][0]).toMatchObject({ model: "gpt-4o" });
  expect(db._chain.update.mock.calls[0][0]).not.toHaveProperty("api_key_encrypted");
});

it.each([
  ["an unknown provider", saved, { provider: "other", model: "m" }, undefined],
  ["no model", saved, { provider: "openai" }, "no_model"],
  ["no key the first time", null, { provider: "openai", model: "m" }, "no_key"],
  ["an address that is not one of the web", saved, { provider: "custom", model: "m", base_url: "file:///etc" }, "bad_address"],
  ["the old key at another address", saved, { provider: "custom", model: "m", base_url: "https://elsewhere.example/v1" }, "key_needed"],
])("refuses %s", async (_what, row, body, code) => {
  stored(row);
  const response = await put(body);
  expect(response.status).toBe(400);
  expect((await response.json()).code).toBe(code);
  expect(db._chain.update).not.toHaveBeenCalled();
  expect(db._chain.insert).not.toHaveBeenCalled();
});

it("says so when nothing is set or it is switched off", async () => {
  for (const row of [null, { ...saved, is_active: false }]) {
    stored(row);
    expect(await (await POST(makeRequest("POST", `${URL}/test`) as never)).json()).toEqual({ result: "not_set" });
  }
});
