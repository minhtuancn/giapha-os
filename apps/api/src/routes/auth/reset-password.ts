// TODO: Migrate to use Supabase Auth or create api_users tables
// The Prisma schema no longer has a User model with password_hash.
// Supabase provides supabase.auth.updateUser({ password }) for this.
// This route needs refactoring to proxy Supabase Auth.

import { FastifyRequest, FastifyReply } from 'fastify';
import { ErrorCodes } from '../../errors';

export async function resetPassword(request: FastifyRequest, reply: FastifyReply) {
  return reply.status(501).send({
    success: false,
    error: {
      code: ErrorCodes.INTERNAL_SERVER_ERROR,
      message: 'Auth endpoint not yet migrated to new schema. Use Supabase Auth directly.',
    },
  });
}
