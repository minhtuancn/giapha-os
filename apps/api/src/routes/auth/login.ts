// TODO: Migrate to use Supabase Auth or create api_users/api_sessions tables
// The Prisma schema no longer has User or UserSession models.
// Profile model (mapped to `profiles` table) does not have email/password_hash fields.
// Supabase manages auth via auth.users which is not exposed through Prisma.
// This route needs either:
//   1. Dedicated api_users/api_sessions Prisma models for Fastify JWT auth, OR
//   2. Refactoring to proxy Supabase Auth (supabase.auth.signInWithPassword)

import { FastifyRequest, FastifyReply } from 'fastify';
import { ErrorCodes } from '../../errors';

export async function login(request: FastifyRequest, reply: FastifyReply) {
  return reply.status(501).send({
    success: false,
    error: {
      code: ErrorCodes.INTERNAL_SERVER_ERROR,
      message: 'Auth endpoint not yet migrated to new schema. Use Supabase Auth directly.',
    },
  });
}
