import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';

const prisma = new PrismaClient();

export async function getPhoto(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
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

    // Get photo with family isolation
    const photo = await prisma.personPhoto.findFirst({
      where: {
        id,
        person: {
          family_id: userRecord.family_id,
        },
      },
    });

    if (!photo) {
      throw new ApiError('NOT_FOUND', 404, 'Photo not found');
    }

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
    console.error('Error getting photo:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to get photo',
    });
  }
}
