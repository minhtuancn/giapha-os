import { expect, test as setup } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const API_URL = process.env.E2E_API_URL || 'http://localhost:8765';
const AUTH_PATH = resolve(process.cwd(), 'e2e/.auth/user.json');

interface LoginResponse {
  access_token: string;
  refresh_token: string;
  token_type?: string;
  expires_in?: number;
  user_id?: string;
  user_role?: string;
}

function writeAuthState(accessToken: string, refreshToken: string) {
  mkdirSync(resolve(AUTH_PATH, '..'), { recursive: true });
  const state = {
    cookies: [
      {
        name: 'access_token',
        value: accessToken,
        domain: 'localhost',
        path: '/',
        expires: -1,
        httpOnly: false,
        secure: false,
        sameSite: 'Lax',
      },
      {
        name: 'refresh_token',
        value: refreshToken,
        domain: 'localhost',
        path: '/',
        expires: -1,
        httpOnly: false,
        secure: false,
        sameSite: 'Lax',
      },
    ],
    origins: [
      {
        origin: 'http://localhost:8765',
        localStorage: [
          { name: 'giapha_access_token', value: accessToken },
          { name: 'giapha_refresh_token', value: refreshToken },
        ],
      },
    ],
  };
  writeFileSync(AUTH_PATH, JSON.stringify(state, null, 2));
}

setup('authenticate', async ({ request }) => {
  // From scripts/seed_sample_data.sql. Without it nothing below can be tested.
  const response = await request.post(`${API_URL}/api/v1/auth/login`, {
    data: { email: 'test@test.com', password: 'Test12345!' },
  });
  expect(response.status()).toBe(200);
  const data = (await response.json()) as LoginResponse;
  writeAuthState(data.access_token, data.refresh_token);
});
