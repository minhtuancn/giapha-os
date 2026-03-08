import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const paramsSchema = z.object({
  id: z.string().regex(/^\d+$/).transform(Number),
});

export async function deleteRelationship(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 401, 'Only editors can delete relationships');
    }

    const { id } = paramsSchema.parse(request.params);

    await prisma.relationships.update({
      where: { id },
      data: { deleted_at: new Date() },
    });

    reply.send({ success: true, message: 'Relationship deleted successfully' });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('INTERNAL_ERROR', 500, 'Failed to delete relationship');
  }
}
