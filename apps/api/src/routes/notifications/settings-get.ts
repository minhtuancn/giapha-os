import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';


export async function getNotificationSettings(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // NotificationSettings is now global (no user_id), with different schema:
    // enabled, days_before (int[]), email_recipients (string[]), thanh_minh_enabled
    // Get the first (and likely only) settings row
    const settings = await prisma.notificationSettings.findFirst();

    if (!settings) {
      // Return default settings
      return reply.send({
        id: null,
        enabled: false,
        days_before: [7],
        email_recipients: [],
        thanh_minh_enabled: false,
        updated_at: null,
      });
    }

    reply.send({
      id: settings.id,
      enabled: settings.enabled,
      days_before: settings.days_before,
      email_recipients: settings.email_recipients,
      thanh_minh_enabled: settings.thanh_minh_enabled,
      updated_at: settings.updated_at,
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error getting notification settings:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to get notification settings',
    });
  }
}
