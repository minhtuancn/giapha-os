// __tests__/lib/webhooks/dispatcher.test.ts

// ── Mock the db adapter ──────────────────────────────────────────────────────
const mockInsert = jest.fn().mockReturnValue({ execute: jest.fn().mockResolvedValue({ data: null, error: null }) });

// `execute` must terminate chains (`.select(...).eq(...).execute()` and
// `.insert(...).execute()` and `.update(...).eq(...).execute()`).
const mockExecute = jest.fn();

// Pre-encrypted secret for testing (encrypted "test-secret-123")
const testSecret = "test-secret-123";
const testSecretEncrypted = "base64:test-encrypted-value"; // We'll mock the decrypt function instead

// Mock the encryption module to return predictable values
jest.mock("@/utils/encryption", () => ({
  encrypt: jest.fn((plain: string) => `encrypted:${plain}`),
  decrypt: jest.fn((cipher: string) => cipher.replace("encrypted:", "")),
}));

const fromMock: any = jest.fn((table: string) => {
  if (table === "webhook_deliveries") {
    return {
      insert: mockInsert,
      execute: jest.fn(),
    };
  }
  if (table === "webhooks") {
    return {
      select: () => ({
        eq: () => ({
          eq: () => ({
            execute: mockExecute,
          }),
        }),
      }),
      update: () => ({
        eq: () => ({
          execute: jest.fn().mockResolvedValue({ data: null, error: null }),
        }),
      }),
    };
  }
  throw new Error(`Unexpected table in mock: ${table}`);
});

jest.mock("@/lib/db", () => ({ getDb: () => ({ from: fromMock }) }));

// ── Imports ──────────────────────────────────────────────────────────────────
import { WEBHOOK_SIGNATURE_HEADER } from "@/lib/webhooks/signature";
import { dispatchEvent } from "@/lib/webhooks/dispatcher";

// ── Helpers ──────────────────────────────────────────────────────────────────
function makeFetcher(
  responder: (url: string | URL | Request, init: any) => Promise<Response>,
) {
  return jest.fn(responder);
}

function responder(status: number, body: string): Promise<Response> {
  return Promise.resolve(
    new Response(body, {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

beforeEach(() => {
  jest.clearAllMocks();
});

// Reset chain return values per test
function setWebhooks(rows: any[]) {
  mockExecute.mockResolvedValue({ data: rows.map(r => ({ ...r, secret_hash: "encrypted:test-secret-123" })), error: null });
}
function setWebhooksError() {
  mockExecute.mockResolvedValue({ data: null, error: new Error("DB down") });
}

// ── Tests ────────────────────────────────────────────────────────────────────
describe("webhooks/dispatcher", () => {
  it("returns empty array when no matching webhooks", async () => {
    setWebhooks([]);
    const fetcher = makeFetcher(async () => responder(200, "ok"));
    const results = await dispatchEvent("fam-1", "member.created", { id: "p1" }, { fetcher });
    expect(results).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("returns empty array and logs when DB query fails", async () => {
    setWebhooksError();
    const fetcher = makeFetcher(async () => responder(200, "ok"));
    const results = await dispatchEvent("fam-1", "member.created", { id: "p1" }, { fetcher });
    expect(results).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("skips webhooks not subscribed to the event", async () => {
    setWebhooks([
      { id: "w1", url: "https://a.example/h", events: ["event.created"], is_active: true },
      { id: "w2", url: "https://b.example/h", events: ["member.deleted"], is_active: true },
    ]);
    const fetcher = makeFetcher(async () => responder(200, "ok"));
    const results = await dispatchEvent("fam-1", "member.created", { id: "p1" }, { fetcher });
    expect(results).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("skips inactive webhooks (DB-side filter)", async () => {
    // Only active webhooks should be returned by the query (we filter is_active=true).
    setWebhooks([]);
    const fetcher = makeFetcher(async () => responder(200, "ok"));
    const results = await dispatchEvent("fam-1", "member.created", { id: "p1" }, { fetcher });
    expect(results).toEqual([]);
  });

  it("POSTs payload + signature header to each matching webhook", async () => {
    setWebhooks([
      { id: "w1", url: "https://a.example/h", events: ["member.created"], is_active: true },
      { id: "w2", url: "https://b.example/h", events: ["member.created", "member.updated"], is_active: true },
    ]);
    const fetcher = makeFetcher(async () => responder(200, "ok"));

    const results = await dispatchEvent(
      "fam-1",
      "member.created",
      { id: "p1", name: "Alice" },
      { fetcher },
    );

    expect(results).toHaveLength(2);
    expect(fetcher).toHaveBeenCalledTimes(2);

    // Both calls should have proper method, headers, body
    for (const call of fetcher.mock.calls) {
      const [url, init] = call as [string, any];
      expect(url).toMatch(/^https:\/\/[ab]\.example\/h$/);
      expect(init.method).toBe("POST");
      expect(init.headers["Content-Type"]).toBe("application/json");
      expect(init.headers[WEBHOOK_SIGNATURE_HEADER]).toMatch(/^sha256=[a-f0-9]{64}$/);

      const parsed = JSON.parse(init.body);
      expect(parsed.event).toBe("member.created");
      expect(parsed.family_id).toBe("fam-1");
      expect(parsed.data).toEqual({ id: "p1", name: "Alice" });
      expect(parsed.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    }

    // Both should succeed
    expect(results[0]).toMatchObject({ status: "ok", status_code: 200 });
    expect(results[1]).toMatchObject({ status: "ok", status_code: 200 });
    expect(typeof results[0].duration_ms).toBe("number");
  });

  it("records failed status when receiver returns non-2xx", async () => {
    setWebhooks([
      { id: "w1", url: "https://a.example/h", events: ["member.created"], is_active: true },
    ]);
    const fetcher = makeFetcher(async () => responder(500, "boom"));

    const results = await dispatchEvent("fam-1", "member.created", { id: "p1" }, { fetcher });
    expect(results[0].status).toBe("failed");
    expect(results[0].status_code).toBe(500);
  });

  it("records error message when fetch throws", async () => {
    setWebhooks([
      { id: "w1", url: "https://a.example/h", events: ["member.created"], is_active: true },
    ]);
    const fetcher = jest.fn(async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;

    const results = await dispatchEvent("fam-1", "member.created", { id: "p1" }, { fetcher });
    expect(results[0].status).toBe("failed");
    expect(results[0].error).toBe("network down");
  });

  it("writes a webhook_deliveries audit row by default", async () => {
    setWebhooks([
      { id: "w1", url: "https://a.example/h", events: ["member.created"], is_active: true },
    ]);
    const fetcher = makeFetcher(async () => responder(200, "ok"));

    await dispatchEvent("fam-1", "member.created", { id: "p1" }, { fetcher });

    // Give the fire-and-forget insert promise a tick to resolve.
    await new Promise((r) => setImmediate(r));
    expect(mockInsert).toHaveBeenCalledTimes(1);
    const insertArg = mockInsert.mock.calls[0][0];
    expect(insertArg.webhook_id).toBe("w1");
    expect(insertArg.event_type).toBe("member.created");
    expect(insertArg.payload.event).toBe("member.created");
    expect(insertArg.payload.data).toEqual({ id: "p1" });
    expect(insertArg.response_status).toBe(200);
  });

  it("does not write audit rows when skip_audit_log is true", async () => {
    setWebhooks([
      { id: "w1", url: "https://a.example/h", events: ["member.created"], is_active: true },
    ]);
    const fetcher = makeFetcher(async () => responder(200, "ok"));

    await dispatchEvent(
      "fam-1",
      "member.created",
      { id: "p1" },
      { fetcher, skip_audit_log: true },
    );
    await new Promise((r) => setImmediate(r));
    expect(mockInsert).not.toHaveBeenCalled();
    // update is only called for non-skipped audit logs, so we don't mock it here
  });
});
