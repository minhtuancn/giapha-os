import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { listPhotosQuerySchema } from '../../validation/photos.js';

const prisma = new PrismaClient();

export async function listPhotos(request: FastifyRequest, reply: FastifyReply) {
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

    // Parse and validate query params
    const query = listPhotosQuerySchema.parse(request.query);
    const skip = (query.page - 1) * query.limit;

    // Build where clause
    const where: any = {};

    if (query.person_id) {
      // Verify person belongs to family
      const person = await prisma.person.findFirst({
        where: { id: query.person_id, family_id: userRecord.family_id },
        select: { id: true },
      });
      if (!person) {
        throw new ApiError('NOT_FOUND', 404, 'Person not found in your family');
      }
      where.person_id = query.person_id;
    } else {
      // Show photos from all family members (via person.family_id)
      where.person = {
        family_id: userRecord.family_id,
      };
    }

    if (query.year !== undefined) {
      where.year = query.year;
    }
    if (query.is_avatar !== undefined) {
      where.is_avatar = query.is_avatar;
    }

    // Fetch photos
    const [photos, total] = await Promise.all([
      prisma.personPhoto.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { created_at: 'desc' },
      }),
      prisma.personPhoto.count({ where }),
    ]);

    reply.send({
      photos: photos.map(p => ({
        id: p.id,
        person_id: p.person_id,
        url: p.url,
        caption: p.caption,
        year: p.year,
        is_avatar: p.is_avatar,
        created_at: p.created_at,
      })),
      total,
      page: query.page,
      pageSize: query.limit,
      hasMore: query.page * query.limit < total,
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error listing photos:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to list photos',
    });
  }
}
