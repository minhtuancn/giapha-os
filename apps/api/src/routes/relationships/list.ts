import { FastifyRequest, FastifyReply } from 'fastify';
import { Prisma } from '@prisma/client';
import { listRelationshipsSchema, relationshipListResponseSchema } from '../../validation/relationships';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function listRelationships(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const query = listRelationshipsSchema.parse(request.query);
    const { page, limit, person_id, type, direction } = query;

    const skip = (page - 1) * limit;

    const where: Prisma.RelationshipsWhereInput = {
      deleted_at: null,
    };

    if (person_id) {
      if (direction === 'outgoing') {
        where.from_person_id = person_id;
      } else if (direction === 'incoming') {
        where.to_person_id = person_id;
      } else {
        where.OR = [
          { from_person_id: person_id },
          { to_person_id: person_id },
        ];
      }
    }

    if (type) {
      where.relationship_type = type;
    }

    const [relationships, total] = await Promise.all([
      prisma.relationships.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
      }),
      prisma.relationships.count({ where }),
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
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid query parameters', { details: error });
    }
    throw error;
  }
}
