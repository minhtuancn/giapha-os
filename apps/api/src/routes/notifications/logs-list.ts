import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';
import { z } from 'zod';

// Updated query schema for NotificationLog
const listNotificationLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  type: z.enum(['birthday', 'death_anniversary', 'custom_event']).optional(),
  person_id: z.string().guid().optional(),
});

export async function listNotificationLogs(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (admin only)
    if (user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'Only admins can view notification logs');
    }

    // Parse and validate query params
    const query = listNotificationLogsQuerySchema.parse(request.query);
    const skip = (query.page - 1) * query.limit;

    // Build where clause (no family_id filter needed)
    const where: any = {};

    if (query.type) {
      where.event_type = query.type;
    }

    if (query.person_id) {
      where.person_id = query.person_id;
    }

    // Fetch notification logs with person name
    const [logs, total] = await Promise.all([
      prisma.notificationLog.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { sent_at: 'desc' },
        include: {
          person: {
            select: { id: true, full_name: true },
          },
        },
      }),
      prisma.notificationLog.count({ where }),
    ]);

    reply.send({
      logs: logs.map(log => ({
        id: log.id,
        person_id: log.person_id,
        person_name: log.person?.full_name ?? null,
        event_type: log.event_type,
        scheduled_date: log.scheduled_date,
        sent_at: log.sent_at,
      })),
      total,
      page: query.page,
      limit: query.limit,
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error listing notification logs:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to list notification logs',
    });
  }
}
