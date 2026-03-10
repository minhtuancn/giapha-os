import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma";
import { randomBytes } from 'crypto';
import { ApiError } from '../../errors.js';
import { createInvitationSchema } from '../../validation/invitations.js';


export async function createInvitation(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (admin only)
    if (user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'Only admins can create invitations');
    }

    // Validate request body
    const body = createInvitationSchema.parse(request.body);

    // Check if pending invitation already exists for this email
    // is_accepted -> uses_count (0 means not yet used)
    const existingInvitation = await prisma.invitation.findFirst({
      where: {
        email: body.email,
        uses_count: 0,
      },
    });

    if (existingInvitation) {
      throw new ApiError('CONFLICT', 409, 'An invitation already exists for this email');
    }

    // Generate unique token
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // Expires in 7 days

    // Create invitation (no family_id, no accepted_by; uses_count replaces is_accepted)
    const invitation = await prisma.invitation.create({
      data: {
        email: body.email,
        role: body.role,
        token,
        invited_by: user.userId,
        max_uses: 1,
        uses_count: 0,
        expires_at: expiresAt,
      },
    });

    reply.status(201).send({
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      token: invitation.token,
      max_uses: invitation.max_uses,
      uses_count: invitation.uses_count,
      created_at: invitation.created_at,
      expires_at: invitation.expires_at,
    });

    // TODO: Send invitation email to recipient
    // await sendInvitationEmail(invitation.email, invitation.token);
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    if (error.code === 'P2002') {
      return reply.status(409).send({
        error: 'CONFLICT',
        message: 'An invitation already exists for this email',
      });
    }
    console.error('Error creating invitation:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to create invitation',
    });
  }
}
