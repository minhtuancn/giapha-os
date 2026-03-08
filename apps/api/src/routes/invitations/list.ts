import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { listInvitationsQuerySchema } from '../../validation/invitations.js';

const prisma = new PrismaClient();

export async function listInvitations(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (admin only)
    if (user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'Only admins can list invitations');
    }

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User does not belong to a family');
    }

    // Parse and validate query params
    const query = listInvitationsQuerySchema.parse(request.query);
    const skip = (query.page - 1) * query.limit;

    // Build where clause
    const where: any = {
      family_id: userRecord.family_id,
    };

    if (query.status === 'pending') {
      where.is_accepted = false;
    } else if (query.status === 'accepted') {
      where.is_accepted = true;
    }

    // Fetch invitations
    const [invitations, total] = await Promise.all([
      prisma.invitation.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { created_at: 'desc' },
      }),
      prisma.invitation.count({ where }),
    ]);

    reply.send({
      invitations: invitations.map(inv => ({
        id: inv.id,
        family_id: inv.family_id,
        email: inv.email,
        role: inv.role,
        token: inv.token,
        is_accepted: inv.is_accepted,
        accepted_by: inv.accepted_by,
        created_at: inv.created_at,
        expires_at: inv.expires_at,
      })),
      total,
      page: query.page,
      pageSize: query.limit,
      hasMore: query.page * query.limit < total,
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error listing invitations:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to list invitations',
    });
  }
}
