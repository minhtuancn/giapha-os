import { makeMockDb, makeRequest } from "../../utils";

jest.mock("@/utils/api/auth", () => ({ verifyAuth: jest.fn() }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));

import { DELETE, PATCH } from "@/app/api/v1/events/[id]/route";
import { POST } from "@/app/api/v1/events/route";
import { getDb } from "@/lib/db";
import { verifyAuth } from "@/utils/api/auth";

const url = "http://localhost:3000/api/v1/events";
const context = { params: Promise.resolve({ id: "e1" }) };
const event = { name: "Họp họ", event_date: "2026-03-04", location: null, content: null, lunar_month: null, lunar_day: null };

describe("custom events", () => {
  let db: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    db = makeMockDb();
    jest.mocked(getDb).mockReturnValue(db as never);
    jest.mocked(verifyAuth).mockResolvedValue({ valid: true, userId: "u1", userRole: "member", profileRole: "member", familyId: "f1" });
    db._chain.single.mockResolvedValue({ data: { id: "e1" }, error: undefined });
  });

  it("creates an event in the active family, whatever family the body names", async () => {
    const res = await POST(makeRequest("POST", url, { ...event, family_id: "f2", created_by: "u2" }) as never);
    expect(res.status).toBe(201);
    expect(db._chain.insert).toHaveBeenCalledWith({ ...event, family_id: "f1", created_by: "u1" });
  });

  it.each([{ ...event, name: " " }, { ...event, event_date: null }, { ...event, event_date: "hôm nay" }, null])(
    "rejects %j",
    async (body) => {
      expect((await POST(makeRequest("POST", url, body as never) as never)).status).toBe(400);
    },
  );

  it.each([
    ["the creator", "u1", 200],
    ["another member", "u2", 403],
  ])("applies changes by %s", async (_who, createdBy, status) => {
    db._chain.maybeSingle.mockResolvedValue({ data: { id: "e1", created_by: createdBy }, error: undefined });
    expect((await PATCH(makeRequest("PATCH", url, event) as never, context)).status).toBe(status);
    expect((await DELETE(makeRequest("DELETE", url) as never, context)).status).toBe(status);
  });

  it("hides events of other families", async () => {
    db._chain.maybeSingle.mockResolvedValue({ data: null, error: undefined });
    expect((await DELETE(makeRequest("DELETE", url) as never, context)).status).toBe(404);
    expect(getDb).toHaveBeenCalledWith(["f1"]);
  });
});
