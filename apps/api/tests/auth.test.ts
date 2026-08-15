import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { PrismaClient } from '@prisma/client';
import { createServer } from '../src/index';
import { FastifyInstance } from 'fastify';

const prisma = new PrismaClient();
let app: FastifyInstance;
const testUserEmail = `test-${Date.now()}@example.com`;
const testUserPassword = 'TestPassword123!';
const rateLimitEmail = `rate-limit-${Date.now()}@example.com`;
let accessToken: string;
let refreshToken: string;

describe('Authentication Endpoints', () => {
  beforeAll(async () => {
    app = await createServer();
    await app.ready();
  });

  afterAll(async () => {
    // Cleanup
    const authUser = await prisma.authUser.findUnique({
      where: { email: testUserEmail },
    });
    if (authUser) {
      await prisma.authSession.deleteMany({ where: { user_id: authUser.id } });
      await prisma.refreshToken.deleteMany({ where: { user_id: authUser.id } });
      await prisma.profile.deleteMany({ where: { id: authUser.id } });
      await prisma.authUser.delete({ where: { id: authUser.id } });
    }
    await app.close();
    await prisma.$disconnect();
  });

  describe('POST /api/v1/auth/register', () => {
    it('should register a new user successfully', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          email: testUserEmail,
          password: testUserPassword,
          firstName: 'Test',
          lastName: 'User',
        },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.user.email).toBe(testUserEmail);
      expect(body.data.access_token).toBeDefined();
      expect(body.data.refresh_token).toBeDefined();

      accessToken = body.data.access_token;
      refreshToken = body.data.refresh_token;
    });

    it('should reject weak passwords', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          email: `weak-${Date.now()}@example.com`,
          password: 'weak', // Too weak
          firstName: 'Test',
        },
      });

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('WEAK_PASSWORD');
    });

    it('should reject duplicate emails', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          email: testUserEmail, // Duplicate
          password: testUserPassword,
          firstName: 'Test2',
        },
      });

      expect(response.statusCode).toBe(409);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('USER_EXISTS');
    });

    it('should reject invalid email', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          email: 'invalid-email',
          password: testUserPassword,
          firstName: 'Test',
        },
      });

      expect(response.statusCode).toBe(400);
      expect(JSON.parse(response.body).error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('should login with valid credentials', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          email: testUserEmail,
          password: testUserPassword,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.user.email).toBe(testUserEmail);
      expect(body.data.access_token).toBeDefined();
      expect(body.data.refresh_token).toBeDefined();
    });

    it('should reject invalid password', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          email: testUserEmail,
          password: 'WrongPassword123!',
        },
      });

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should reject non-existent user', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          email: 'nonexistent@example.com',
          password: testUserPassword,
        },
      });

      expect(response.statusCode).toBe(401);
      expect(JSON.parse(response.body).error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should implement rate limiting', async () => {
      // Make multiple failed attempts
      for (let i = 0; i < 3; i++) {
        await app.inject({
          method: 'POST',
          url: '/api/v1/auth/login',
          payload: {
            email: rateLimitEmail,
            password: 'WrongPassword123!',
          },
        });
      }

      // Fourth attempt should be rate limited
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          email: rateLimitEmail,
          password: testUserPassword, // Even with correct password
        },
      });

      expect(response.statusCode).toBe(429);
      expect(JSON.parse(response.body).error.code).toBe('RATE_LIMIT_EXCEEDED');
    });
  });

  describe('POST /api/v1/auth/refresh', () => {
    it('should refresh access token with valid refresh token', async () => {
      // First login to get tokens
      const loginResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          email: testUserEmail,
          password: testUserPassword,
        },
      });

      const { refresh_token: newRefreshToken } = JSON.parse(loginResponse.body).data;

      // Then refresh
      const refreshResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/refresh',
        payload: {
          refreshToken: newRefreshToken,
        },
      });

      expect(refreshResponse.statusCode).toBe(200);
      const body = JSON.parse(refreshResponse.body);
      expect(body.data.access_token).toBeDefined();

      const replayResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/refresh',
        payload: {
          refreshToken: newRefreshToken,
        },
      });
      expect(replayResponse.statusCode).toBe(401);
    });

    it('should reject invalid refresh token', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/refresh',
        payload: {
          refreshToken: 'invalid-token',
        },
      });

      expect(response.statusCode).toBe(401);
      expect(JSON.parse(response.body).error.code).toBe('TOKEN_INVALID');
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('should logout and revoke refresh token', async () => {
      // Get valid token first
      const loginResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          email: testUserEmail,
          password: testUserPassword,
        },
      });

      const {
        access_token: logoutAccessToken,
        refresh_token: tokenToRevoke,
      } = JSON.parse(loginResponse.body).data;

      // Logout
      const logoutResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/logout',
        headers: {
          authorization: `Bearer ${logoutAccessToken}`,
        },
        payload: {
          refreshToken: tokenToRevoke,
        },
      });

      expect(logoutResponse.statusCode).toBe(200);
      expect(JSON.parse(logoutResponse.body).success).toBe(true);

      // Try to use revoked token - should fail
      const refreshResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/refresh',
        payload: {
          refreshToken: tokenToRevoke,
        },
      });

      expect(refreshResponse.statusCode).toBe(401);
    });
  });

  describe('POST /api/v1/auth/forgot-password', () => {
    it('should handle forgot password request', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/forgot-password',
        payload: {
          email: testUserEmail,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.message).toBeDefined();
    });

    it('should not reveal if user exists', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/forgot-password',
        payload: {
          email: 'nonexistent@example.com',
        },
      });

      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.body).success).toBe(true);
    });
  });

  describe('POST /api/v1/auth/reset-password', () => {
    it('should reject invalid reset token', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/reset-password',
        payload: {
          token: 'invalid-token',
          password: 'NewPassword123!',
        },
      });

      expect(response.statusCode).toBe(401);
      expect(JSON.parse(response.body).error.code).toBe('TOKEN_INVALID');
    });

    it('should reject weak new password', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/reset-password',
        payload: {
          token: 'some-token',
          password: 'weak',
        },
      });

      expect(response.statusCode).toBe(400);
      expect(JSON.parse(response.body).error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject whitespace-only reset tokens before database access', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/reset-password',
        payload: {
          token: '   ',
          password: 'NewPassword123!',
        },
      });

      expect(response.statusCode).toBe(400);
      expect(JSON.parse(response.body).error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/auth/me', () => {
    it('should return current user profile with valid token', async () => {
      // Get valid access token
      const loginResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          email: testUserEmail,
          password: testUserPassword,
        },
      });

      const { access_token: validToken } = JSON.parse(loginResponse.body).data;

      // Get profile
      const profileResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/auth/me',
        headers: {
          authorization: `Bearer ${validToken}`,
        },
      });

      expect(profileResponse.statusCode).toBe(200);
      const body = JSON.parse(profileResponse.body);
      expect(body.success).toBe(true);
      expect(body.data.email).toBe(testUserEmail);
      expect(body.data.id).toBeDefined();
    });

    it('should reject request without token', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/auth/me',
      });

      expect(response.statusCode).toBe(401);
      expect(JSON.parse(response.body).error.code).toBe('UNAUTHORIZED');
    });

    it('should reject request with invalid token', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/auth/me',
        headers: {
          authorization: 'Bearer invalid-token',
        },
      });

      expect(response.statusCode).toBe(401);
    });
  });
});
