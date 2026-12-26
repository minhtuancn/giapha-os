import { FastifyRequest, FastifyReply } from 'fastify';
import { createRelationshipSchema, relationshipResponseSchema } from '../../validation/relationships.js';
import { ApiError } from '../../errors.js';
import { prisma } from "../../lib/prisma.js";


export async function createRelationship(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 401, 'Only editors can create relationships');
    }

    const body = createRelationshipSchema.parse(request.body);

    // Verify both persons exist (single-family app, no family_id check needed)
    const [personA, personB] = await Promise.all([
      prisma.person.findUnique({ where: { id: body.person_a } }),
      prisma.person.findUnique({ where: { id: body.person_b } }),
    ]);

    if (!personA || !personB) {
      throw new ApiError('NOT_FOUND', 404, 'One or both persons not found');
    }

    // Create relationship
    const relationship = await prisma.relationship.create({
      data: {
        person_a: body.person_a,
        person_b: body.person_b,
        type: body.type,
        note: body.note,
        marriage_order: body.marriage_order,
        marriage_start_year: body.marriage_start_year,
        marriage_end_year: body.marriage_end_year,
      },
    });

    const response = relationshipResponseSchema.parse(relationship);
    reply.status(201).send(response);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request body');
    }
    throw error;
  }
}
