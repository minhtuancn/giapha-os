import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../errors.js';
import { prisma } from "../../lib/prisma.js";


const updateSettingsSchema = z.record(z.string(), z.string().nullable());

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

    // FamilySettings now uses key/value pattern (setting_key unique)
    // Upsert each key/value pair
    const results: Record<string, string | null> = {};
    for (const [key, value] of Object.entries(body)) {
      const row = await prisma.familySettings.upsert({
        where: { setting_key: key },
        update: {
          setting_value: value,
          updated_by: user.userId,
        },
        create: {
          setting_key: key,
          setting_value: value,
          updated_by: user.userId,
        },
      });
      results[row.setting_key] = row.setting_value;
    }

    reply.send(results);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request body');
    }
    throw error;
  }
}
