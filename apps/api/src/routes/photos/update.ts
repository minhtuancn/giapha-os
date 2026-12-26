import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';
import { updatePhotoSchema } from '../../validation/photos.js';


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

    const { id } = request.params as { id: string };

    // Verify photo exists (single-family app, no family_id filter)
    const existingPhoto = await prisma.personPhoto.findUnique({
      where: { id },
    });

    if (!existingPhoto) {
      throw new ApiError('NOT_FOUND', 404, 'Photo not found');
    }

    // Validate request body
    const body = updatePhotoSchema.parse(request.body);

    // Update photo: year and is_avatar fields no longer exist
    const photo = await prisma.personPhoto.update({
      where: { id },
      data: {
        ...(body.caption !== undefined && { caption: body.caption || null }),
      },
    });

    reply.send({
      id: photo.id,
      person_id: photo.person_id,
      storage_path: photo.storage_path,
      caption: photo.caption,
      uploaded_by: photo.uploaded_by,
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
