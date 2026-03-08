import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { listAdminMembersQuerySchema } from '../../validation/admin.js';

const prisma = new PrismaClient();

export async function listAdminMembers(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (admin only)
    if (user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'Only admins can view member list');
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
    const query = listAdminMembersQuerySchema.parse(request.query);
    const skip = (query.page - 1) * query.limit;

    // Build where clause
    const where: any = {
      family_id: userRecord.family_id,
    };

    if (query.role) {
      where.role = query.role;
    }

    if (query.status) {
      where.account_status = query.status;
    }

    // Fetch members
    const [members, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: query.limit,
        select: {
          id: true,
          email: true,
          full_name: true,
          role: true,
          account_status: true,
          created_at: true,
          updated_at: true,
        },
        orderBy: { created_at: 'desc' },
      }),
      prisma.user.count({ where }),
    ]);

    reply.send({
      members: members.map(m => ({
        id: m.id,
        email: m.email,
        full_name: m.full_name,
        role: m.role,
        account_status: m.account_status,
        created_at: m.created_at,
        updated_at: m.updated_at,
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
    console.error('Error listing admin members:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to list members',
    });
  }
}
