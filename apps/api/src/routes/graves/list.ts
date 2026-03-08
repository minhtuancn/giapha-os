import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { listGravesQuerySchema } from '../../validation/graves.js';

const prisma = new PrismaClient();

export async function listGraves(request: FastifyRequest, reply: FastifyReply) {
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
    const query = listGravesQuerySchema.parse(request.query);
    const skip = (query.page - 1) * query.limit;

    // Build where clause
    const where: any = {
      person: {
        family_id: userRecord.family_id,
      },
    };

    if (query.person_id) {
      where.person_id = query.person_id;
    }

    if (query.cemetery_name) {
      where.cemetery_name = {
        contains: query.cemetery_name,
        mode: 'insensitive',
      };
    }

    // Fetch graves
    const [graves, total] = await Promise.all([
      prisma.graveRecord.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { created_at: 'desc' },
      }),
      prisma.graveRecord.count({ where }),
    ]);

    reply.send({
      graves: graves.map(g => ({
        id: g.id,
        person_id: g.person_id,
        cemetery_name: g.cemetery_name,
        tomb_number: g.tomb_number,
        latitude: g.latitude,
        longitude: g.longitude,
        notes: g.notes,
        panorama_url: g.panorama_url,
        created_at: g.created_at,
        updated_at: g.updated_at,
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
    console.error('Error listing graves:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to list graves',
    });
  }
}
