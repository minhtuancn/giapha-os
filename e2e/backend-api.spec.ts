import { test, expect } from '@playwright/test';

let TOKEN = '';
let USER_ID = '';

test.beforeAll(async ({ request }) => {
  const resp = await request.post(`/api/v1/auth/login`, {
    data: { email: 'test@test.com', password: 'Test12345!' },
  });
  const body = await resp.json();
  TOKEN = body.access_token;
  USER_ID = body.user_id;
});

function authHeaders() {
  return { Authorization: `Bearer ${TOKEN}` };
}

test.describe('D. Backend API Tests', () => {

  test('D1. Auth - Login returns valid tokens', async ({ request }) => {
    const resp = await request.post(`/api/v1/auth/login`, {
      data: { email: 'test@test.com', password: 'Test12345!' },
    });
    expect(resp.status()).toBe(200);
    const body = await resp.json();
    expect(body.access_token).toBeTruthy();
    expect(body.refresh_token).toBeTruthy();
    expect(body.user_role).toBe('member');
    expect(body.token_type).toBe('Bearer');
  });

  test('D2. Auth - Refresh token', async ({ request }) => {
    // First login to get refresh token
    const loginResp = await request.post(`/api/v1/auth/login`, {
      data: { email: 'test@test.com', password: 'Test12345!' },
    });
    const { refresh_token } = await loginResp.json();

    const resp = await request.post(`/api/v1/auth/refresh`, {
      data: { refresh_token },
    });
    expect(resp.status()).toBe(200);
    expect((await resp.json()).access_token).toBeTruthy();
  });

  test('D3. Auth - Wrong credentials rejected', async ({ request }) => {
    const resp = await request.post(`/api/v1/auth/login`, {
      data: { email: 'wrong@test.com', password: 'wrongpassword' },
    });
    expect(resp.status()).toBe(401);
    const body = await resp.json();
    expect(body.code).toBe('AUTH_FAILED');
  });

  test('D4. Auth - Missing token rejected', async ({ request }) => {
    const resp = await request.get(`/api/v1/me`);
    expect(resp.status()).toBe(401);
  });

  test('D5. GET /api/v1/me', async ({ request }) => {
    const resp = await request.get(`/api/v1/me`, { headers: authHeaders() });
    expect(resp.status()).toBe(200);
    const body = await resp.json();
    expect(body.profile.role).toBe('member');
    expect(body.profile.is_active).toBe(true);
  });

  test('D6. GET /api/v1/persons', async ({ request }) => {
    const resp = await request.get(`/api/v1/persons`, { headers: authHeaders() });
    expect(resp.status()).toBe(200);
    const body = await resp.json();
    expect(body.persons).toBeInstanceOf(Array);
    expect(body.persons.length).toBeGreaterThan(0);

    // Check data shape
    const p = body.persons[0];
    expect(p).toHaveProperty('id');
    expect(p).toHaveProperty('full_name');
    expect(p).toHaveProperty('gender');
  });

  test('D7. GET /api/v1/persons with ordering', async ({ request }) => {
    const resp = await request.get(
      `/api/v1/persons?order_by=birth_year&order_direction=desc&limit=3`,
      { headers: authHeaders() }
    );
    expect(resp.status()).toBe(200);
    const body = await resp.json();
    expect(body.persons.length).toBeLessThanOrEqual(3);
  });

  test('D8. GET /api/v1/relationships', async ({ request }) => {
    const resp = await request.get(`/api/v1/relationships`, { headers: authHeaders() });
    expect(resp.status()).toBe(200);
    const body = await resp.json();
    expect(body.relationships).toBeInstanceOf(Array);

    if (body.relationships.length > 0) {
      const r = body.relationships[0];
      expect(r).toHaveProperty('person_a');
      expect(r).toHaveProperty('person_b');
      expect(r).toHaveProperty('type');
    }
  });

  test('D9. GET /api/v1/branches', async ({ request }) => {
    const resp = await request.get(`/api/v1/branches`, { headers: authHeaders() });
    expect(resp.status()).toBe(200);
    const body = await resp.json();
    expect(body.branches).toBeInstanceOf(Array);
  });

  test('D10. GET /api/v1/persons/:id', async ({ request }) => {
    // Get first person
    const listResp = await request.get(`/api/v1/persons`, { headers: authHeaders() });
    const { persons } = await listResp.json();
    const personId = persons[0].id;

    const resp = await request.get(`/api/v1/persons/${personId}`, { headers: authHeaders() });
    expect(resp.status()).toBe(200);
    const body = await resp.json();
  });

  test('D11. GET /api/v1/export', async ({ request }) => {
    const resp = await request.get(`/api/v1/export`, { headers: authHeaders() });
    expect(resp.status()).toBe(200);
    const body = await resp.json();
    expect(body).toHaveProperty('persons');
    expect(body).toHaveProperty('relationships');
    expect(body).toHaveProperty('version');
  });

  test('D12. GET /api/v1/sync', async ({ request }) => {
    const resp = await request.get(`/api/v1/sync`, { headers: authHeaders() });
    expect(resp.status()).toBe(200);
    const body = await resp.json();
    expect(body).toHaveProperty('timestamp');
    expect(body).toHaveProperty('persons');
    expect(body).toHaveProperty('relationships');
  });

  test('D13. GET /api/v1/persons/search', async ({ request }) => {
    const resp = await request.get(`/api/v1/persons/search?q=${encodeURIComponent("Nguyễn")}`, { headers: authHeaders() });
    expect(resp.status()).toBe(200);
    expect((await resp.json()).persons.length).toBeGreaterThan(0);
  });

  test('D14. GET /api/v1/docs', async ({ request }) => {
    const resp = await request.get(`/api/v1/docs`);
    expect(resp.status()).toBe(200);
    expect((await resp.json()).info.title).toBeTruthy();
  });

  test('D15. POST /api/v1/persons - Create person', async ({ request }) => {
    const resp = await request.post(`/api/v1/persons`, {
      headers: authHeaders(),
      data: {
        full_name: 'Test Playwright Person',
        gender: 'male',
        birth_year: 2000,
        generation: 4,
      },
    });
    expect(resp.status()).toBe(201);
    const body = await resp.json();
    expect(body.person.full_name).toBe('Test Playwright Person');
  });

  test('D17. Login checks its input', async ({ request }) => {
    const resp = await request.post(`/api/v1/auth/login`, {
      data: { email: 'x', password: 'short' },
    });
    // Should get validation error, not rate limited
    expect(resp.status()).toBe(400);
    const body = await resp.json();
    expect(body.code).toBe('INVALID_EMAIL');
  });
});
