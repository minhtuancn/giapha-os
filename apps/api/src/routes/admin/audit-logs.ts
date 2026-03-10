import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { listAuditLogsQuerySchema } from '../../validation/admin.js';

const prisma = new PrismaClient();

export async function listAuditLogs(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (admin only)
    if (user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'Only admins can view audit logs');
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
    const query = listAuditLogsQuerySchema.parse(request.query);
    const skip = (query.page - 1) * query.limit;

    // Build where clause — scope to user's family via user relation
    const where: any = {
      user: {
        family_id: userRecord.family_id,
      },
    };

    if (query.action) {
      where.action = query.action;
    }

    if (query.entity_type) {
      where.entity_type = query.entity_type;
    }

    // Fetch audit logs
    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: query.limit,
        select: {
          id: true,
          user_id: true,
          action: true,
          entity_type: true,
          entity_id: true,
          changes: true,
          created_at: true,
        },
        orderBy: { created_at: 'desc' },
      }),
      prisma.auditLog.count({ where }),
    ]);

    reply.send({
      logs: logs.map(log => ({
        id: log.id,
        user_id: log.user_id,
        action: log.action,
        entity_type: log.entity_type,
        entity_id: log.entity_id,
        changes: log.changes,
        created_at: log.created_at,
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
    console.error('Error listing audit logs:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to list audit logs',
    });
  }
}
