import jwt from '@fastify/jwt';
import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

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
  fastify.decorate('authenticate', async function (request: FastifyRequest, reply: FastifyReply) {
    try {
      await request.jwtVerify();
    } catch (err) {
      reply.status(401).send({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid or missing authentication token',
        },
      });
    }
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
