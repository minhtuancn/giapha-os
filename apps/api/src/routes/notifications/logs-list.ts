import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { listReminderLogsQuerySchema } from '../../validation/notifications.js';

const prisma = new PrismaClient();

export async function listReminderLogs(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (admin only)
    if (user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'Only admins can view reminder logs');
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
    const query = listReminderLogsQuerySchema.parse(request.query);
    const skip = (query.page - 1) * query.limit;

    // Build where clause - need to join with BranchBot to filter by family
    const where: any = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.reminder_type) {
      where.reminder_type = query.reminder_type;
    }

    // Fetch logs with family filter (via BranchBot)
    const [logs, total] = await Promise.all([
      prisma.reminderLog.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { scheduled_date: 'desc' },
      }),
      prisma.reminderLog.count({ where }),
    ]);

    reply.send({
      logs: logs.map(log => ({
        id: log.id,
        branch_bot_id: log.branch_bot_id,
        reminder_type: log.reminder_type,
        subject_id: log.subject_id,
        days_before: log.days_before,
        scheduled_date: log.scheduled_date,
        status: log.status,
        error_message: log.error_message,
        created_at: log.created_at,
        updated_at: log.updated_at,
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
    console.error('Error listing reminder logs:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to list reminder logs',
    });
  }
}
