import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { updatePhotoSchema } from '../../validation/photos.js';

const prisma = new PrismaClient();

export async function updatePhoto(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (editor+)
    if (!['admin', 'editor'].includes(user.role)) {
      throw new ApiError('FORBIDDEN', 403, 'You do not have permission to update photos');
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

    // Verify photo exists and belongs to family
    const existingPhoto = await prisma.personPhoto.findFirst({
      where: {
        id,
        person: {
          family_id: userRecord.family_id,
        },
      },
    });

    if (!existingPhoto) {
      throw new ApiError('NOT_FOUND', 404, 'Photo not found');
    }

    // Validate request body
    const body = updatePhotoSchema.parse(request.body);

    // Update photo
    const photo = await prisma.personPhoto.update({
      where: { id },
      data: {
        ...(body.caption !== undefined && { caption: body.caption || null }),
        ...(body.year !== undefined && { year: body.year || null }),
        ...(body.is_avatar !== undefined && { is_avatar: body.is_avatar }),
      },
    });

    reply.send({
      id: photo.id,
      person_id: photo.person_id,
      url: photo.url,
      caption: photo.caption,
      year: photo.year,
      is_avatar: photo.is_avatar,
      created_at: photo.created_at,
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error updating photo:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to update photo',
    });
  }
}
