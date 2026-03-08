import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { updateNotificationSettingsSchema } from '../../validation/notifications.js';

const prisma = new PrismaClient();

export async function updateNotificationSettings(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Validate request body
    const body = updateNotificationSettingsSchema.parse(request.body);

    // Get or create settings
    let settings = await prisma.notificationSettings.findUnique({
      where: { user_id: user.userId },
    });

    if (!settings) {
      settings = await prisma.notificationSettings.create({
        data: {
          user_id: user.userId,
          notify_on_birthday: true,
          notify_on_death_anniversary: true,
          notify_on_custom_events: true,
          notify_on_family_event: true,
          notify_on_member_added: true,
          notification_channels: ['email'],
        },
      });
    }

    // Update settings
    const updated = await prisma.notificationSettings.update({
      where: { user_id: user.userId },
      data: {
        ...(body.notify_on_birthday !== undefined && { notify_on_birthday: body.notify_on_birthday }),
        ...(body.notify_on_death_anniversary !== undefined && { notify_on_death_anniversary: body.notify_on_death_anniversary }),
        ...(body.notify_on_custom_events !== undefined && { notify_on_custom_events: body.notify_on_custom_events }),
        ...(body.notify_on_family_event !== undefined && { notify_on_family_event: body.notify_on_family_event }),
        ...(body.notify_on_member_added !== undefined && { notify_on_member_added: body.notify_on_member_added }),
        ...(body.notification_channels !== undefined && { notification_channels: body.notification_channels }),
      },
    });

    reply.send({
      id: updated.id,
      user_id: updated.user_id,
      notify_on_birthday: updated.notify_on_birthday,
      notify_on_death_anniversary: updated.notify_on_death_anniversary,
      notify_on_custom_events: updated.notify_on_custom_events,
      notify_on_family_event: updated.notify_on_family_event,
      notify_on_member_added: updated.notify_on_member_added,
      notification_channels: updated.notification_channels,
      created_at: updated.created_at,
      updated_at: updated.updated_at,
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
