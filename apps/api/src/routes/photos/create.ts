import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { createPhotoSchema } from '../../validation/photos.js';

const prisma = new PrismaClient();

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

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User does not belong to a family');
    }

    // Validate request body
    const body = createPhotoSchema.parse(request.body);

    // Verify person exists and belongs to family
    const person = await prisma.person.findFirst({
      where: { id: body.person_id, family_id: userRecord.family_id },
      select: { id: true },
    });

    if (!person) {
      throw new ApiError('NOT_FOUND', 404, 'Person not found in your family');
    }

    // Create photo
    const photo = await prisma.personPhoto.create({
      data: {
        person_id: body.person_id,
        url: body.url,
        caption: body.caption || null,
        year: body.year || null,
        is_avatar: body.is_avatar || false,
      },
    });

    reply.status(201).send({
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
