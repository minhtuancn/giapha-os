import { makeRequest } from "../../utils";
import { GET } from "@/app/api/v1/wards/route";

jest.mock("next/cache", () => ({
  unstable_cache: (fn: any) => fn,
}));

jest.mock("@/lib/db", () => ({
  getDb: jest.fn(() => ({
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({
        data: [{ id: 10001, name: "Phường Dịch Vọng", province_id: 1, type: "phuong" }],
      }),
    })),
  })),
}));

describe("GET /api/v1/wards", () => {
  it("returns 400 when province_id is missing", async () => {
    const req = makeRequest("GET", "http://localhost:3000/api/v1/wards");
    const res = await GET(req as any);
    expect(res.status).toBe(400);
  });

  it("returns 200 with wards when province_id is provided", async () => {
    const req = makeRequest("GET", "http://localhost:3000/api/v1/wards?province_id=1");
    const res = await GET(req as any);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual([{ id: 10001, name: "Phường Dịch Vọng", province_id: 1, type: "phuong" }]);
  });
});
