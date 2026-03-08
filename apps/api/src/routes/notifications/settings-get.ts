import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';

const prisma = new PrismaClient();

export async function getNotificationSettings(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Get user's notification settings
    const settings = await prisma.notificationSettings.findUnique({
      where: { user_id: user.userId },
    });

    if (!settings) {
      // Create default settings if not exists
      const defaultSettings = await prisma.notificationSettings.create({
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

      return reply.send({
        id: defaultSettings.id,
        user_id: defaultSettings.user_id,
        notify_on_birthday: defaultSettings.notify_on_birthday,
        notify_on_death_anniversary: defaultSettings.notify_on_death_anniversary,
        notify_on_custom_events: defaultSettings.notify_on_custom_events,
        notify_on_family_event: defaultSettings.notify_on_family_event,
        notify_on_member_added: defaultSettings.notify_on_member_added,
        notification_channels: defaultSettings.notification_channels,
        created_at: defaultSettings.created_at,
        updated_at: defaultSettings.updated_at,
      });
    }

    reply.send({
      id: settings.id,
      user_id: settings.user_id,
      notify_on_birthday: settings.notify_on_birthday,
      notify_on_death_anniversary: settings.notify_on_death_anniversary,
      notify_on_custom_events: settings.notify_on_custom_events,
      notify_on_family_event: settings.notify_on_family_event,
      notify_on_member_added: settings.notify_on_member_added,
      notification_channels: settings.notification_channels,
      created_at: settings.created_at,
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
