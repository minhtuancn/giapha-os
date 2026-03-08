import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const paramsSchema = z.object({
  id: z.string().regex(/^\d+$/).transform(Number),
});

export async function deletePerson(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    // Check auth - require editor role
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 'Only editors can delete persons', {
        required_role: 'editor',
      });
    }

    const { id } = paramsSchema.parse(request.params);

    // Verify person exists
    const person = await prisma.persons.findUnique({
      where: { id },
    });

    if (!person || person.deleted_at) {
      throw new ApiError('NOT_FOUND', 404, 'Person not found', { id });
    }

    // Soft delete
    await prisma.persons.update({
      where: { id },
      data: { deleted_at: new Date() },
    });

    reply.send({ success: true, message: 'Person deleted successfully' });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid person ID', { details: error });
    }
    throw error;
  }
}
