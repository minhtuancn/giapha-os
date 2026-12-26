import { makeRequest } from "../../../utils";

jest.mock("@/utils/api/auth", () => ({ verifyAuth: jest.fn() }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));

import { GET, POST } from "@/app/api/v1/admin/api-keys/route";
import { getDb } from "@/lib/db";
import { verifyAuth } from "@/utils/api/auth";

const url = "http://localhost:3000/api/v1/admin/api-keys";

it.each([
  ["an anonymous caller", { valid: false }, 401],
  ["a family owner", { valid: true, userId: "u1", userRole: "owner", profileRole: "member", familyId: "f1" }, 403],
])("refuses %s", async (_who, auth, status) => {
  jest.mocked(verifyAuth).mockResolvedValue(auth);
  expect((await GET(makeRequest("GET", url) as never)).status).toBe(status);
  expect((await POST(makeRequest("POST", url, { name: "x" }) as never)).status).toBe(status);
  expect(getDb).not.toHaveBeenCalled();
});
