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

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User not associated with a family');
    }

    // Verify branch belongs to user's family
    const branch = await prisma.branch.findUnique({
      where: { id },
      select: { family_id: true },
    });

    if (!branch) {
      throw new ApiError('NOT_FOUND', 404, 'Branch not found');
    }

    if (branch.family_id !== userRecord.family_id) {
      throw new ApiError('FORBIDDEN', 403, 'No access to this branch');
    }

    await prisma.branch.delete({
      where: { id },
    });

    reply.send({ success: true, message: 'Branch deleted successfully' });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('INTERNAL_ERROR', 500, 'Failed to delete branch');
  }
}
