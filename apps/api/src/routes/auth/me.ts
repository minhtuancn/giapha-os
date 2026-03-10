// TODO: Migrate to use Supabase Auth or create api_users tables
// The Prisma schema no longer has a User model with email/full_name/avatar_url.
// Profile model exists but doesn't have email (that's in Supabase auth.users).
// This route needs either:
//   1. Dedicated api_users Prisma model, OR
//   2. Combining Supabase auth.getUser() with prisma.profile.findUnique()

import { FastifyRequest, FastifyReply } from 'fastify';
import { ErrorCodes } from '../../errors';

export async function getCurrentUser(request: FastifyRequest, reply: FastifyReply) {
  return reply.status(501).send({
    success: false,
    error: {
      code: ErrorCodes.INTERNAL_SERVER_ERROR,
      message: 'Auth endpoint not yet migrated to new schema. Use Supabase Auth directly.',
    },
  });
}
