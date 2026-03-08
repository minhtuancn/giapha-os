import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { updatePersonSchema, personResponseSchema } from '../../validation/persons';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const paramsSchema = z.object({
  id: z.string().regex(/^\d+$/).transform(Number),
});

export async function updatePerson(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    // Check auth
    if (!request.user) {
      throw new ApiError('UNAUTHORIZED', 401, 'Authentication required');
    }

    const { id } = paramsSchema.parse(request.params);
    const body = updatePersonSchema.parse(request.body);

    // Verify person exists
    const person = await prisma.persons.findUnique({
      where: { id },
    });

    if (!person || person.deleted_at) {
      throw new ApiError('NOT_FOUND', 404, 'Person not found', { id });
    }

    // Authorization check: editor+ or self
    const isEditor = ['admin', 'editor'].includes(user?.role);
    const isSelf = user?.id === person.created_by;

    if (!isEditor && !isSelf) {
      throw new ApiError('FORBIDDEN', 'You can only update your own details', { id });
    }

    // If branch_id is provided, verify it exists
    if (body.branch_id) {
      const branch = await prisma.branches.findUnique({
        where: { id: body.branch_id },
      });
      if (!branch) {
        throw new ApiError('NOT_FOUND', 404, 'Branch not found', { branch_id: body.branch_id });
      }
    }

    // Update person
    const updated = await prisma.persons.update({
      where: { id },
      data: body,
    });

    const response = personResponseSchema.parse({
      ...updated,
      ...(isEditor ? {
        religion: updated.religion,
        marital_status: updated.marital_status,
        notes: updated.notes,
        relationship_notes: updated.relationship_notes,
      } : {}),
    });

    reply.send(response);
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request', { details: error });
    }
    throw error;
  }
}
