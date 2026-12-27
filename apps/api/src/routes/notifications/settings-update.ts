import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';
import { z } from 'zod';

// New schema for global NotificationSettings
const updateNotificationSettingsSchema = z.object({
  enabled: z.boolean().optional(),
  days_before: z.array(z.number().int()).optional(),
  email_recipients: z.array(z.string()).optional(),
  thanh_minh_enabled: z.boolean().optional(),
});

export async function updateNotificationSettings(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Only admins should update global notification settings
    if (user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'Only admins can update notification settings');
    }

    // Validate request body
    const body = updateNotificationSettingsSchema.parse(request.body);

    // NotificationSettings is now global (no user_id)
    // Get or create the settings row
    let settings = await prisma.notificationSettings.findFirst();

    if (!settings) {
      settings = await prisma.notificationSettings.create({
        data: {
          enabled: body.enabled ?? false,
          days_before: body.days_before ?? [7],
          email_recipients: body.email_recipients ?? [],
          thanh_minh_enabled: body.thanh_minh_enabled ?? false,
        },
      });
    } else {
      settings = await prisma.notificationSettings.update({
        where: { id: settings.id },
        data: {
          ...(body.enabled !== undefined && { enabled: body.enabled }),
          ...(body.days_before !== undefined && { days_before: body.days_before }),
          ...(body.email_recipients !== undefined && { email_recipients: body.email_recipients }),
          ...(body.thanh_minh_enabled !== undefined && { thanh_minh_enabled: body.thanh_minh_enabled }),
        },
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
    console.error('Error updating notification settings:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to update notification settings',
    });
  }
}
