import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../errors.js';
import { prisma } from "../../lib/prisma.js";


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

    // Verify person exists in a family the user can access.
    const person = await prisma.person.findFirst({
      where: {
        id,
        family: { members: { some: { user_id: user.userId } } },
      },
    });

    if (!person) {
      throw new ApiError('NOT_FOUND', 404, 'Person not found');
    }

    // Hard delete (is_deleted field no longer exists)
    await prisma.person.delete({
      where: { id },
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
