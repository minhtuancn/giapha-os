import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { updateRelationshipSchema, relationshipResponseSchema } from '../../validation/relationships.js';
import { ApiError } from '../../errors.js';
import { prisma } from "../../lib/prisma.js";


const paramsSchema = z.object({
  id: z.string(),
});

export async function updateRelationship(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 401, 'Only editors can update relationships');
    }

    const { id } = paramsSchema.parse(request.params);
    const body = updateRelationshipSchema.parse(request.body);

    // Verify relationship exists
    const relationship = await prisma.relationship.findUnique({
      where: { id },
      include: { personA: true, personB: true },
    });

    if (!relationship) {
      throw new ApiError('NOT_FOUND', 404, 'Relationship not found');
    }

    // Update
    const updated = await prisma.relationship.update({
      where: { id },
      data: {
        type: body.type || relationship.type,
        note: body.note !== undefined ? body.note : relationship.note,
        marriage_order: body.marriage_order !== undefined ? body.marriage_order : relationship.marriage_order,
        marriage_start_year: body.marriage_start_year !== undefined ? body.marriage_start_year : relationship.marriage_start_year,
        marriage_end_year: body.marriage_end_year !== undefined ? body.marriage_end_year : relationship.marriage_end_year,
      },
    });

    const response = relationshipResponseSchema.parse(updated);
    reply.send(response);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request body');
    }
    throw error;
  }
}
