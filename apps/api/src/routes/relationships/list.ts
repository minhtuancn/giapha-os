import { FastifyRequest, FastifyReply } from 'fastify';
import { listRelationshipsSchema, relationshipListResponseSchema } from '../../validation/relationships';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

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

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User not associated with a family');
    }

    // Build where clause - relationships for family members
    const where: any = {
      from_person: {
        family_id: userRecord.family_id,
        is_deleted: false,
      },
      to_person: {
        family_id: userRecord.family_id,
        is_deleted: false,
      },
    };

    if (person_id) {
      where.OR = [
        { from_id: person_id },
        { to_id: person_id },
      ];
    }

    if (type) {
      where.relationship_type = {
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
