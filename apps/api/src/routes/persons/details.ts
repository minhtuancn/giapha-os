import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { personDetailsResponseSchema } from '../../validation/persons';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const paramsSchema = z.object({
  id: z.string().regex(/^\d+$/).transform(Number),
});

export async function getPersonDetails(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    // Check auth - require editor role
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 'Only editors can view person details', {
        required_role: 'editor',
      });
    }

    const { id } = paramsSchema.parse(request.params);

    const person = await prisma.persons.findUnique({
      where: { id },
      select: {
        notes: true,
        religion: true,
        marital_status: true,
        relationship_notes: true,
      },
    });

    if (!person) {
      throw new ApiError('NOT_FOUND', 404, 'Person not found', { id });
    }

    const response = personDetailsResponseSchema.parse(person);

    reply.send(response);
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid person ID', { details: error });
    }
    throw error;
  }
}
