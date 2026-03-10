import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { acceptInvitationSchema } from '../../validation/invitations.js';
import { hashPassword } from '../../utils/password.js';

const prisma = new PrismaClient();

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

    // Check if already accepted
    if (invitation.is_accepted) {
      throw new ApiError('CONFLICT', 409, 'This invitation has already been accepted');
    }

    // Check if expired
    if (new Date() > invitation.expires_at) {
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

    // Handle acceptance
    // Check if user already exists with this email
    let user = await prisma.user.findUnique({
      where: { email: invitation.email },
    });

    // If user doesn't exist, create account with temporary password
    if (!user) {
      const crypto = await import('crypto');
      const tempPassword = crypto.randomBytes(32).toString('hex');
      const hashedPassword = await hashPassword(tempPassword);

      user = await prisma.user.create({
        data: {
          email: invitation.email,
          password_hash: hashedPassword,
          family_id: invitation.family_id,
          role: invitation.role,
          // TODO: Send welcome email with password reset link
        },
      });
    } else {
      // Update existing user to add to family if not already
      user = await prisma.user.update({
        where: { email: invitation.email },
        data: {
          family_id: invitation.family_id,
          role: invitation.role,
        },
      });
    }

    // Mark invitation as accepted
    await prisma.invitation.update({
      where: { token },
      data: {
        is_accepted: true,
        accepted_by: user.id,
      },
    });

    reply.send({
      success: true,
      message: 'Invitation accepted successfully',
      user_id: user.id,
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
