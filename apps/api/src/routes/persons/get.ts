import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { personResponseSchema } from '../../validation/persons';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const paramsSchema = z.object({
  id: z.string().regex(/^\d+$/).transform(Number),
});

export async function getPerson(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const { id } = paramsSchema.parse(request.params);

    const person = await prisma.persons.findUnique({
      where: { id },
    });

    if (!person || person.deleted_at) {
      throw new ApiError('NOT_FOUND', 404, 'Person not found', { id });
    }

    // Role-based field filtering
    const isEditor = request.user && ['admin', 'editor'].includes(user?.role);
    const isSelf = request.user && user?.id === person.created_by;

    const response = personResponseSchema.parse({
      ...person,
      // Only include private fields if editor or self
      ...(isEditor || isSelf ? {
        religion: person.religion,
        marital_status: person.marital_status,
        notes: person.notes,
        relationship_notes: person.relationship_notes,
      } : {}),
    });

    reply.send(response);
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid person ID', { details: error });
    }
    throw error;
  }
}
