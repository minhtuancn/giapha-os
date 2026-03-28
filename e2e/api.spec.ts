import { test, expect } from "@playwright/test";

const API_KEY = process.env.TEST_API_KEY || "test-api-key-giapha-2024";

test.describe("API v1 Endpoints", () => {
  const headers = { Authorization: `Bearer ${API_KEY}` };

  test("GET /api/v1/stats returns stats", async ({ request }) => {
    const response = await request.get("/api/v1/stats", { headers });
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data).toHaveProperty("total");
    expect(data).toHaveProperty("by_gender");
  });

  test("GET /api/v1/members returns member list", async ({ request }) => {
    const response = await request.get("/api/v1/members", { headers });
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data).toHaveProperty("data");
    expect(Array.isArray(data.data)).toBe(true);
  });

  test("GET /api/v1/persons/search returns results", async ({ request }) => {
    const response = await request.get("/api/v1/persons/search?q=test", { headers });
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data).toHaveProperty("persons");
  });

  test("POST /api/v1/persons/create creates a person", async ({ request }) => {
    const response = await request.post("/api/v1/persons/create", {
      headers: { ...headers, "Content-Type": "application/json" },
      data: {
        full_name: "E2E Test Person",
        gender: "male",
        generation: 1,
      },
    });
    expect(response.status()).toBe(201);
    const data = await response.json();
    expect(data.person).toHaveProperty("id");
    expect(data.person.full_name).toBe("E2E Test Person");
  });
});
