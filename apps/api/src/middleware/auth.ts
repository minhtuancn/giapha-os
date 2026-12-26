import jwt from '@fastify/jwt';
import { FastifyInstance, FastifyRequest } from 'fastify';
import { ApiError } from '../errors.js';
import { findUserById } from '../utils/local-auth.js';

/**
 * Configure JWT authentication middleware for Fastify
 */
export async function configureJwt(fastify: FastifyInstance): Promise<void> {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('FATAL: JWT_SECRET environment variable is required. Generate one with: openssl rand -hex 64');
  }

  await fastify.register(jwt, {
    secret,
    sign: {
      expiresIn: '15m', // Access token: 15 minutes
    },
  });

  // Decorate Fastify with auth guard
  fastify.decorate('authenticate', async function (request: FastifyRequest) {
    try {
      await request.jwtVerify();
    } catch {
      throw new ApiError('UNAUTHORIZED', 401, 'Invalid or missing authentication token');
    }

    const payload = request.user as { sub?: string; role?: string };
    if (!payload.sub) {
      throw new ApiError('UNAUTHORIZED', 401, 'Invalid authentication token');
    }

    const user = await findUserById(payload.sub);
    if (!user || !user.is_active || user.account_status !== 'active') {
      throw new ApiError('UNAUTHORIZED', 401, 'User account is not active');
    }

    // Existing handlers use userId; normalize local JWT claims at boundary.
    request.user = {
      ...payload,
      userId: user.id,
      email: user.email,
      role: user.role,
    };
  });

  fastify.addHook('onRequest', async (request) => {
    const publicAuthRoute = /^\/api\/v1\/auth\/(register|login|refresh|logout|forgot-password|reset-password)(?:\?|$)/.test(request.url);
    if (publicAuthRoute || request.url === '/health' || request.url === '/') {
      return;
    }
    await fastify.authenticate(request);
  });
}

/**
 * Type declaration for Fastify with JWT
 */
declare module 'fastify' {
  interface FastifyInstance {
    authenticate: any;
  }
}
