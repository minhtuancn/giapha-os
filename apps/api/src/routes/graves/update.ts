import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { updateGraveSchema } from '../../validation/graves.js';

const prisma = new PrismaClient();

export async function updateGrave(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (editor+)
    if (!['admin', 'editor'].includes(user.role)) {
      throw new ApiError('FORBIDDEN', 403, 'You do not have permission to update grave records');
    }

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User does not belong to a family');
    }

    const { id } = request.params as { id: string };

    // Verify grave exists and belongs to family
    const existingGrave = await prisma.graveRecord.findFirst({
      where: {
        id,
        person: {
          family_id: userRecord.family_id,
        },
      },
    });

    if (!existingGrave) {
      throw new ApiError('NOT_FOUND', 404, 'Grave record not found');
    }

    // Validate request body
    const body = updateGraveSchema.parse(request.body);

    // Update grave record
    const grave = await prisma.graveRecord.update({
      where: { id },
      data: {
        ...(body.cemetery_name !== undefined && { cemetery_name: body.cemetery_name || null }),
        ...(body.tomb_number !== undefined && { tomb_number: body.tomb_number || null }),
        ...(body.latitude !== undefined && { latitude: body.latitude || null }),
        ...(body.longitude !== undefined && { longitude: body.longitude || null }),
        ...(body.notes !== undefined && { notes: body.notes || null }),
        ...(body.panorama_url !== undefined && { panorama_url: body.panorama_url || null }),
      },
    });

    reply.send({
      id: grave.id,
      person_id: grave.person_id,
      cemetery_name: grave.cemetery_name,
      tomb_number: grave.tomb_number,
      latitude: grave.latitude,
      longitude: grave.longitude,
      notes: grave.notes,
      panorama_url: grave.panorama_url,
      created_at: grave.created_at,
      updated_at: grave.updated_at,
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error updating grave:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to update grave record',
    });
  }
}
