import { test, expect } from "@playwright/test";

test.describe("API v1 Endpoints", () => {
  let token = "";

  test.beforeAll(async ({ request }) => {
    const r = await request.post("/api/v1/auth/login", {
      data: { email: "test@test.com", password: "Test12345!" },
    });
    expect(r.ok()).toBeTruthy();
    const b = await r.json();
    token = b.access_token;
  });

  test("GET /api/v1/stats returns stats", async ({ request }) => {
    const response = await request.get("/api/v1/stats", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data).toHaveProperty("total");
  });

  test("GET /api/v1/persons returns person list", async ({ request }) => {
    const response = await request.get("/api/v1/persons", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data).toHaveProperty("persons");
    expect(Array.isArray(data.persons)).toBe(true);
  });

  test("GET /api/v1/persons/search returns results", async ({ request }) => {
    const response = await request.get("/api/v1/persons/search?q=Nguyễn", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data).toHaveProperty("persons");
  });
});
