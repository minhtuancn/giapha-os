import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';
import { listPhotosQuerySchema } from '../../validation/photos.js';


export async function listPhotos(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Parse and validate query params
    const query = listPhotosQuerySchema.parse(request.query);
    const skip = (query.page - 1) * query.limit;

    // Build where clause (single-family app, no family_id filter)
    const where: any = {};

    if (query.person_id) {
      where.person_id = query.person_id;
    }

    // year and is_avatar fields no longer exist on PersonPhoto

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
        storage_path: p.storage_path,
        caption: p.caption,
        uploaded_by: p.uploaded_by,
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
