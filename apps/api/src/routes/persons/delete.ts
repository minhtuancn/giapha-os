import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const paramsSchema = z.object({
  id: z.string(),
});

export async function deletePerson(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 401, 'Only editors can delete persons');
    }

    const { id } = paramsSchema.parse(request.params);

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User not associated with a family');
    }

    // Verify person exists and belongs to family
    const person = await prisma.person.findUnique({
      where: { id },
    });

    if (!person || person.is_deleted) {
      throw new ApiError('NOT_FOUND', 404, 'Person not found');
    }

    if (person.family_id !== userRecord.family_id) {
      throw new ApiError('FORBIDDEN', 403, 'No access to this person');
    }

    // Soft delete
    await prisma.person.update({
      where: { id },
      data: { is_deleted: true },
    });

    reply.send({ success: true, message: 'Person deleted successfully' });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request parameters');
    }
    throw error;
  }
}
