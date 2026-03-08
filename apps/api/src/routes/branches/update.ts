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
