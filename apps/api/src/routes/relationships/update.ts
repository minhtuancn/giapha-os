import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { updateRelationshipSchema, relationshipResponseSchema } from '../../validation/relationships';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const paramsSchema = z.object({
  id: z.string().regex(/^\d+$/).transform(Number),
});

export async function updateRelationship(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 401, 'Only editors can update relationships');
    }

    const { id } = paramsSchema.parse(request.params);
    const body = updateRelationshipSchema.parse(request.body);

    const relationship = await prisma.relationships.update({
      where: { id },
      data: body,
    });

    const response = relationshipResponseSchema.parse(relationship);
    reply.send(response);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('INTERNAL_ERROR', 500, 'Failed to update relationship');
  }
}
