import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { updatePersonDetailsSchema, personDetailsResponseSchema } from '../../validation/persons';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const paramsSchema = z.object({
  id: z.string().regex(/^\d+$/).transform(Number),
});

export async function updatePersonDetails(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    // Check auth - require editor role
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 'Only editors can update person details', {
        required_role: 'editor',
      });
    }

    const { id } = paramsSchema.parse(request.params);
    const body = updatePersonDetailsSchema.parse(request.body);

    // Verify person exists
    const person = await prisma.persons.findUnique({
      where: { id },
    });

    if (!person || person.deleted_at) {
      throw new ApiError('NOT_FOUND', 404, 'Person not found', { id });
    }

    // Update details
    const updated = await prisma.persons.update({
      where: { id },
      data: body,
      select: {
        notes: true,
        religion: true,
        marital_status: true,
        relationship_notes: true,
      },
    });

    const response = personDetailsResponseSchema.parse(updated);

    reply.send(response);
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request', { details: error });
    }
    throw error;
  }
}
