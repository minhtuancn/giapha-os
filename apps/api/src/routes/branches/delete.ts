import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const paramsSchema = z.object({
  id: z.string(),
});

export async function deleteBranch(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 401, 'Only editors can delete branches');
    }

    const { id } = paramsSchema.parse(request.params);

    await prisma.branch.delete({
      where: { id },
    });

    reply.send({ success: true, message: 'Branch deleted successfully' });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('INTERNAL_ERROR', 500, 'Failed to delete branch');
  }
}
