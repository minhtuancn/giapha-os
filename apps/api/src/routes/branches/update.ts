import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { updateBranchSchema, branchResponseSchema } from '../../validation/branches.js';
import { ApiError } from '../../errors.js';
import { prisma } from "../../lib/prisma.js";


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

    const existing = await prisma.branch.findFirst({
      where: {
        id,
        family: { members: { some: { user_id: user.userId } } },
      },
    });

    if (!existing) {
      throw new ApiError('NOT_FOUND', 404, 'Branch not found');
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
