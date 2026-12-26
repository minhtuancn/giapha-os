import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';
import { listGravesQuerySchema } from '../../validation/graves.js';


export async function listGraves(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Parse and validate query params
    const query = listGravesQuerySchema.parse(request.query);
    const skip = (query.page - 1) * query.limit;

    // Build where clause (single-family app, no family_id filter)
    const where: any = {};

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
        cemetery_address: g.cemetery_address,
        gps_lat: g.gps_lat,
        gps_lng: g.gps_lng,
        epitaph: g.epitaph,
        cause_of_death: g.cause_of_death,
        burial_type: g.burial_type,
        grave_status: g.grave_status,
        remains_status: g.remains_status,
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
