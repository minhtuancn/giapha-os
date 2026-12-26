import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../errors.js';
import { prisma } from "../../lib/prisma.js";


const paramsSchema = z.object({
  id: z.string(),
});

export async function deleteRelationship(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 401, 'Only editors can delete relationships');
    }

    const { id } = paramsSchema.parse(request.params);

    // Verify relationship exists
    const relationship = await prisma.relationship.findUnique({
      where: { id },
    });

    if (!relationship) {
      throw new ApiError('NOT_FOUND', 404, 'Relationship not found');
    }

    // Delete
    await prisma.relationship.delete({
      where: { id },
    });

    reply.send({ success: true, message: 'Relationship deleted successfully' });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request parameters');
    }
    throw error;
  }
}
