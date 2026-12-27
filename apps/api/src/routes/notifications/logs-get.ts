import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';


export async function getNotificationLog(request: FastifyRequest, reply: FastifyReply) {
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

    const { id } = request.params as { id: string };

    // ReminderLog -> NotificationLog with different fields:
    // person_id, event_type, scheduled_date, sent_at
    const log = await prisma.notificationLog.findUnique({
      where: { id },
    });

    if (!log) {
      throw new ApiError('NOT_FOUND', 404, 'Notification log not found');
    }

    reply.send({
      id: log.id,
      person_id: log.person_id,
      event_type: log.event_type,
      scheduled_date: log.scheduled_date,
      sent_at: log.sent_at,
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error getting notification log:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to get notification log',
    });
  }
}
