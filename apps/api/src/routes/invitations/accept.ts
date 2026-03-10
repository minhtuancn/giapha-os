// TODO: Migrate to use Supabase Auth or create api_users tables
// The accept invitation flow previously created/updated a User record with
// email/password_hash/family_id, but the User model no longer exists.
// Profile model doesn't have email/password_hash.
// This needs to be refactored to either:
//   1. Use Supabase Auth to create the user account, then create a Profile, OR
//   2. Create dedicated api_users Prisma model

import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma";
import { ApiError } from '../../errors.js';
import { acceptInvitationSchema } from '../../validation/invitations.js';


export async function acceptInvitation(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { token } = request.params as { token: string };

    // Validate request body
    const body = acceptInvitationSchema.parse(request.body);

    // Find invitation by token
    const invitation = await prisma.invitation.findUnique({
      where: { token },
    });

    if (!invitation) {
      throw new ApiError('NOT_FOUND', 404, 'Invitation not found');
    }

    // Check if already fully used (uses_count >= max_uses)
    if (invitation.uses_count >= invitation.max_uses) {
      throw new ApiError('CONFLICT', 409, 'This invitation has already been fully used');
    }

    // Check if expired (expires_at is optional now)
    if (invitation.expires_at && new Date() > invitation.expires_at) {
      throw new ApiError('GONE', 410, 'This invitation has expired');
    }

    // Handle rejection
    if (body.action === 'reject') {
      await prisma.invitation.delete({
        where: { token },
      });

      return reply.send({
        success: true,
        message: 'Invitation rejected',
      });
    }

    // Handle acceptance: increment uses_count
    // TODO: The actual user creation needs Supabase Auth integration
    // For now, just increment the counter
    await prisma.invitation.update({
      where: { token },
      data: {
        uses_count: { increment: 1 },
      },
    });

    reply.send({
      success: true,
      message: 'Invitation accepted. User account creation requires Supabase Auth integration.',
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error accepting invitation:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to process invitation',
    });
  }
}
