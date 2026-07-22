import { test as setup } from '@playwright/test';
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
          { name: 'access_token', value: accessToken },
          { name: 'refresh_token', value: refreshToken },
        ],
      },
    ],
  };
  writeFileSync(AUTH_PATH, JSON.stringify(state, null, 2));
}

setup('authenticate', async ({ request }) => {
  // Login via the Docker API (full stack) to obtain real tokens.
  // Use test@test.com which exists in the database
  let data: LoginResponse | null = null;
  try {
    const response = await request.post(`${API_URL}/api/v1/auth/login`, {
      data: { email: 'test@test.com', password: 'Test12345!' },
      timeout: 15000,
    });
    if (response.ok()) {
      data = (await response.json()) as LoginResponse;
    } else {
      const body = await response.json();
      console.warn(`Auth API responded ${response.status()}: ${JSON.stringify(body)}, using fallback mock state.`);
    }
  } catch (err) {
    console.warn(`Auth API unreachable (${(err as Error).message}), using fallback mock state.`);
  }

  if (data?.access_token && data.access_token !== 'undefined') {
    writeAuthState(data.access_token, data.refresh_token);
    console.log('Auth state written from live API tokens.');
  } else {
    // Fallback: tests that need real API data are skipped in CI; this keeps
    // them from crashing with "undefined" tokens.
    writeAuthState('mock-token-for-playwright-tests', 'mock-refresh-token');
    console.log('Auth state written from fallback mock tokens.');
  }
});
