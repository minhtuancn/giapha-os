import { FastifyRequest, FastifyReply } from 'fastify';
import { listRelationshipsSchema, relationshipListResponseSchema } from '../../validation/relationships.js';
import { ApiError } from '../../errors.js';
import { prisma } from "../../lib/prisma.js";


export async function listRelationships(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'Authentication required');
    }

    const query = listRelationshipsSchema.parse(request.query);
    const { page, limit, person_id, type, order_direction } = query;

    const skip = (page - 1) * limit;

    // Build where clause (single-family app, no family_id filtering needed)
    const where: any = {};

    if (person_id) {
      where.OR = [
        { person_a: person_id },
        { person_b: person_id },
      ];
    }

    if (type) {
      where.type = {
        contains: type,
      };
    }

    const [relationships, total] = await Promise.all([
      prisma.relationship.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: order_direction },
      }),
      prisma.relationship.count({ where }),
    ]);

    const response = relationshipListResponseSchema.parse({
      relationships,
      total,
      page,
      limit,
      hasMore: skip + limit < total,
    });

    reply.send(response);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid query parameters');
    }
    throw error;
  }
}
