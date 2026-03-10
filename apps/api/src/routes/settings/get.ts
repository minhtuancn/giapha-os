import { FastifyRequest, FastifyReply } from 'fastify';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function getSettings(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'Authentication required');
    }

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User not associated with a family');
    }

    // Get settings
    const settings = await prisma.familySettings.findUnique({
      where: { family_id: userRecord.family_id },
    });

    if (!settings) {
      throw new ApiError('NOT_FOUND', 404, 'Family settings not found');
    }

    // Hide sensitive fields from non-admin users
    if (user.role !== 'admin') {
      const { api_key_value, public_share_token, ...safeSettings } = settings as any;
      reply.send(safeSettings);
      return;
    }

    reply.send(settings);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw error;
  }
}
