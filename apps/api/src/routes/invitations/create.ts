import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'crypto';
import { ApiError } from '../../errors.js';
import { createInvitationSchema } from '../../validation/invitations.js';

const prisma = new PrismaClient();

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

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User does not belong to a family');
    }

    // Validate request body
    const body = createInvitationSchema.parse(request.body);

    // Check if user already exists in this family
    const existingUser = await prisma.user.findFirst({
      where: {
        email: body.email,
        family_id: userRecord.family_id,
      },
    });

    if (existingUser) {
      throw new ApiError('CONFLICT', 409, 'User is already a member of this family');
    }

    // Check if invitation already exists
    const existingInvitation = await prisma.invitation.findFirst({
      where: {
        family_id: userRecord.family_id,
        email: body.email,
        is_accepted: false,
      },
    });

    if (existingInvitation) {
      throw new ApiError('CONFLICT', 409, 'An invitation already exists for this email');
    }

    // Generate unique token
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // Expires in 7 days

    // Create invitation
    const invitation = await prisma.invitation.create({
      data: {
        family_id: userRecord.family_id,
        email: body.email,
        role: body.role,
        token,
        invited_by: user.userId,
        expires_at: expiresAt,
      },
    });

    reply.status(201).send({
      id: invitation.id,
      family_id: invitation.family_id,
      email: invitation.email,
      role: invitation.role,
      token: invitation.token,
      is_accepted: invitation.is_accepted,
      accepted_by: invitation.accepted_by,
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
