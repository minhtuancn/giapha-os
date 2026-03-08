import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const updateSettingsSchema = z.object({
  api_key_value: z.string().optional().nullable(),
  public_share_token: z.string().optional().nullable(),
});

export async function updateSettings(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user || user.role !== 'admin') {
      throw new ApiError('UNAUTHORIZED', 401, 'Only admins can update settings');
    }

    const body = updateSettingsSchema.parse(request.body);

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User not associated with a family');
    }

    // Update settings
    const settings = await prisma.familySettings.update({
      where: { family_id: userRecord.family_id },
      data: {
        api_key_value: body.api_key_value,
        public_share_token: body.public_share_token,
      },
    });

    reply.send(settings);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request body');
    }
    throw error;
  }
}
