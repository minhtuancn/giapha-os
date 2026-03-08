import { FastifyRequest, FastifyReply } from 'fastify';
import { updateSettingsSchema, settingsResponseSchema } from '../../validation/settings';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function updateSettings(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 401, 'Only editors can update settings');
    }

    const body = updateSettingsSchema.parse(request.body);

    // Get or create settings
    let settings = await prisma.family_settings.findFirst({
      orderBy: { updated_at: 'desc' },
    });

    if (!settings) {
      settings = await prisma.family_settings.create({
        data: {
          family_name: body.family_name || 'My Family',
          timezone: body.timezone || 'Asia/Ho_Chi_Minh',
          language: body.language || 'vi',
          color_scheme: body.color_scheme || 'auto',
          ...body,
        },
      });
    } else {
      settings = await prisma.family_settings.update({
        where: { id: settings.id },
        data: body,
      });
    }

    const response = settingsResponseSchema.parse(settings);
    reply.send(response);
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request body');
    }
    throw error;
  }
}
