import { makeRequest, makeMockDb } from '../../../utils';

jest.mock('@/utils/api/auth', () => ({
  verifyAuth: jest.fn(),
}));
jest.mock('@/lib/db', () => ({
  getDb: jest.fn(),
}));
jest.mock('@/utils/api/cors', () => ({
  getCorsHeaders: jest.fn(() => ({})),
}));

import { verifyAuth } from '@/utils/api/auth';
import { getDb } from '@/lib/db';
import { GET as LIST_LINKED } from '@/app/api/v1/auth/social/link/route';
import { DELETE as UNLINK } from '@/app/api/v1/auth/social/link/[provider]/route';

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("Social Link API Routes", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
  });

  describe("GET /api/v1/auth/social/link", () => {
    it("returns 401 when unauthorized", async () => {
      mockVerifyAuth.mockResolvedValueOnce({ valid: false });
      const req = makeRequest("GET", "http://localhost:3000/api/v1/auth/social/link");
      const res = await LIST_LINKED(req as any);
      expect(res.status).toBe(401);
    });

    it("returns linked accounts list on success", async () => {
      mockVerifyAuth.mockResolvedValueOnce({ valid: true, userId: "user-123" });
      const mockAccounts = [
        { provider: "google", email: "test@gmail.com", avatar_url: "http://avatar.com", created_at: "2026-07-29T00:00:00Z" }
      ];
      mockDb._chain.execute.mockResolvedValueOnce({ data: mockAccounts, error: undefined });

      const req = makeRequest("GET", "http://localhost:3000/api/v1/auth/social/link");
      const res = await LIST_LINKED(req as any);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.linked).toEqual(mockAccounts);
      expect(mockDb.from).toHaveBeenCalledWith("accounts");
    });
  });

  describe("DELETE /api/v1/auth/social/link/[provider]", () => {
    it("returns 401 when unauthorized", async () => {
      mockVerifyAuth.mockResolvedValueOnce({ valid: false });
      const req = makeRequest("DELETE", "http://localhost:3000/api/v1/auth/social/link/google");
      const res = await UNLINK(req as any, { params: Promise.resolve({ provider: "google" }) });
      expect(res.status).toBe(401);
    });

    it("prevents unlinking if it is the only login method and no password is set", async () => {
      mockVerifyAuth.mockResolvedValueOnce({ valid: true, userId: "user-123" });
      
      // accounts count = 1
      mockDb._chain.execute.mockResolvedValueOnce({ data: [{ id: "acc-1" }], error: undefined });
      // authUser has_password = false
      mockDb._chain.execute.mockResolvedValueOnce({ data: { has_password: false }, error: undefined });

      const req = makeRequest("DELETE", "http://localhost:3000/api/v1/auth/social/link/google");
      const res = await UNLINK(req as any, { params: Promise.resolve({ provider: "google" }) });
      
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toContain("Cannot remove last login method");
    });

    it("successfully deletes the link if user has other options", async () => {
      mockVerifyAuth.mockResolvedValueOnce({ valid: true, userId: "user-123" });
      
      // accounts count = 2
      mockDb._chain.execute.mockResolvedValueOnce({ data: [{ id: "acc-1" }, { id: "acc-2" }], error: undefined });
      // authUser has_password = false
      mockDb._chain.execute.mockResolvedValueOnce({ data: { has_password: false }, error: undefined });
      // delete execution
      mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });

      const req = makeRequest("DELETE", "http://localhost:3000/api/v1/auth/social/link/google");
      const res = await UNLINK(req as any, { params: Promise.resolve({ provider: "google" }) });
      
      expect(res.status).toBe(200);
      expect(mockDb.from).toHaveBeenLastCalledWith("accounts");
    });
  });
});
