import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { updateBranchSchema, branchResponseSchema } from '../../validation/branches';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const paramsSchema = z.object({
  id: z.string(),
});

export async function updateBranch(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 401, 'Only editors can update branches');
    }

    const { id } = paramsSchema.parse(request.params);
    const body = updateBranchSchema.parse(request.body);

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User not associated with a family');
    }

    // Verify branch belongs to user's family
    const existing = await prisma.branch.findUnique({
      where: { id },
      select: { family_id: true },
    });

    if (!existing) {
      throw new ApiError('NOT_FOUND', 404, 'Branch not found');
    }

    if (existing.family_id !== userRecord.family_id) {
      throw new ApiError('FORBIDDEN', 403, 'No access to this branch');
    }

    const branch = await prisma.branch.update({
      where: { id },
      data: body,
    });

    const response = branchResponseSchema.parse(branch);
    reply.send(response);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('INTERNAL_ERROR', 500, 'Failed to update branch');
  }
}
