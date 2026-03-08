import { FastifyRequest, FastifyReply } from 'fastify';
import { settingsResponseSchema } from '../../validation/settings';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function getSettings(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    // Get first (and only) family settings record
    const settings = await prisma.family_settings.findFirst({
      orderBy: { updated_at: 'desc' },
    });

    if (!settings) {
      // Return default settings if none exist
      const defaults = {
        id: 0,
        family_name: 'My Family',
        description: null,
        timezone: 'Asia/Ho_Chi_Minh',
        language: 'vi',
        color_scheme: 'auto',
        notification_email: null,
        notify_on_family_event: true,
        notify_on_member_added: true,
        notify_on_birthday: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      reply.send(settingsResponseSchema.parse(defaults));
      return;
    }

    const response = settingsResponseSchema.parse(settings);
    reply.send(response);
  } catch (error) {
    throw new ApiError('INTERNAL_ERROR', 500, 'Failed to retrieve settings');
  }
}
