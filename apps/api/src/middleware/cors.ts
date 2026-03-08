import cors from '@fastify/cors';
import { FastifyInstance } from 'fastify';

/**
 * Configure CORS middleware for Fastify
 */
export async function configureCors(fastify: FastifyInstance): Promise<void> {
  const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:3001').split(',');

  await fastify.register(cors, {
    origin: allowedOrigins.map(o => o.trim()),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    maxAge: 86400, // 24 hours
  });
}
