import { FastifyRequest, FastifyReply } from 'fastify';
import { ApiError } from '../../errors.js';
import { prisma } from "../../lib/prisma.js";


export async function getSettings(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'Authentication required');
    }

    // FamilySettings now uses key/value pattern (setting_key/setting_value)
    // No family_id — global settings table
    const settingsRows = await prisma.familySettings.findMany();

    if (!settingsRows.length) {
      throw new ApiError('NOT_FOUND', 404, 'Family settings not found');
    }

    // Convert key/value rows to an object
    const settings: Record<string, string | null> = {};
    for (const row of settingsRows) {
      settings[row.setting_key] = row.setting_value;
    }

    // Hide sensitive fields from non-admin users
    if (user.role !== 'admin') {
      delete settings['api_key_value'];
      delete settings['public_share_token'];
    }

    reply.send(settings);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw error;
  }
}
