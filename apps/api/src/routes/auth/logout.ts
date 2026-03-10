// TODO: Migrate to use Supabase Auth or create api_users/api_sessions tables
// The Prisma schema no longer has UserSession model.
// Supabase manages sessions internally.
// This route needs either:
//   1. Dedicated api_sessions Prisma model for Fastify JWT auth, OR
//   2. Refactoring to proxy Supabase Auth (supabase.auth.signOut)

import { FastifyRequest, FastifyReply } from 'fastify';
import { ErrorCodes } from '../../errors';

export async function logout(request: FastifyRequest, reply: FastifyReply) {
  return reply.status(501).send({
    success: false,
    error: {
      code: ErrorCodes.INTERNAL_SERVER_ERROR,
      message: 'Auth endpoint not yet migrated to new schema. Use Supabase Auth directly.',
    },
  });
}
