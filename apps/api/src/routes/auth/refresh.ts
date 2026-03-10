// TODO: Migrate to use Supabase Auth or create api_users/api_sessions tables
// The Prisma schema no longer has User or UserSession models.
// Supabase manages sessions internally via auth.sessions.
// This route needs either:
//   1. Dedicated api_sessions Prisma model for Fastify JWT auth, OR
//   2. Refactoring to proxy Supabase Auth (supabase.auth.refreshSession)

import { FastifyRequest, FastifyReply } from 'fastify';
import { ErrorCodes } from '../../errors';

export async function refresh(request: FastifyRequest, reply: FastifyReply) {
  return reply.status(501).send({
    success: false,
    error: {
      code: ErrorCodes.INTERNAL_SERVER_ERROR,
      message: 'Auth endpoint not yet migrated to new schema. Use Supabase Auth directly.',
    },
  });
}
