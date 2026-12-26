import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';
import { createPhotoSchema } from '../../validation/photos.js';


export async function createPhoto(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (editor+)
    if (!['admin', 'editor'].includes(user.role)) {
      throw new ApiError('FORBIDDEN', 403, 'You do not have permission to upload photos');
    }

    // Validate request body
    const body = createPhotoSchema.parse(request.body);

    // Verify person exists (single-family app, no family_id check)
    const person = await prisma.person.findUnique({
      where: { id: body.person_id },
      select: { id: true },
    });

    if (!person) {
      throw new ApiError('NOT_FOUND', 404, 'Person not found');
    }

    // Create photo
    const photo = await prisma.personPhoto.create({
      data: {
        person_id: body.person_id,
        storage_path: body.storage_path,
        caption: body.caption || null,
        uploaded_by: user.userId,
      },
    });

    reply.status(201).send({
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
    if (error.code === 'P2025') {
      return reply.status(404).send({
        error: 'NOT_FOUND',
        message: 'Person not found',
      });
    }
    console.error('Error creating photo:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to create photo',
    });
  }
}
