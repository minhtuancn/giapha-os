import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';

const prisma = new PrismaClient();

export async function getReminderLog(request: FastifyRequest, reply: FastifyReply) {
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

    const { id } = request.params as { id: string };

    // Get reminder log
    const log = await prisma.reminderLog.findUnique({
      where: { id },
    });

    if (!log) {
      throw new ApiError('NOT_FOUND', 404, 'Reminder log not found');
    }

    reply.send({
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
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error getting reminder log:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to get reminder log',
    });
  }
}
