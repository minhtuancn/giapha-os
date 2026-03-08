import { FastifyRequest, FastifyReply } from 'fastify';
import { createRelationshipSchema, relationshipResponseSchema } from '../../validation/relationships';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function createRelationship(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 'Only editors can create relationships', {
        required_role: 'editor',
      });
    }

    const body = createRelationshipSchema.parse(request.body);

    // Verify both persons exist
    const [fromPerson, toPerson] = await Promise.all([
      prisma.persons.findUnique({ where: { id: body.from_person_id } }),
      prisma.persons.findUnique({ where: { id: body.to_person_id } }),
    ]);

    if (!fromPerson) {
      throw new ApiError('NOT_FOUND', 404, 'From person not found', { id: body.from_person_id });
    }
    if (!toPerson) {
      throw new ApiError('NOT_FOUND', 404, 'To person not found', { id: body.to_person_id });
    }

    const relationship = await prisma.relationships.create({
      data: body,
    });

    const response = relationshipResponseSchema.parse(relationship);
    reply.status(201).send(response);
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request body', { details: error });
    }
    throw error;
  }
}
