import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';
import { listInvitationsQuerySchema } from '../../validation/invitations.js';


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

    // Parse and validate query params
    const query = listInvitationsQuerySchema.parse(request.query);
    const skip = (query.page - 1) * query.limit;

    const memberships = await prisma.familyMember.findMany({
      where: { user_id: user.userId, role: 'admin' },
      select: { family_id: true },
    });
    const familyIds = memberships.map(({ family_id }) => family_id);

    const where: any = {
      branch: { family_id: { in: familyIds } },
    };

    if (query.status === 'pending') {
      where.uses_count = 0;
    } else if (query.status === 'accepted') {
      where.uses_count = { gt: 0 };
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
        email: inv.email,
        role: inv.role,
        token: inv.token,
        max_uses: inv.max_uses,
        uses_count: inv.uses_count,
        branch_id: inv.branch_id,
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
