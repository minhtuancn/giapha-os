import { FastifyRequest, FastifyReply } from 'fastify';
import { createBranchSchema, branchResponseSchema } from '../../validation/branches';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function createBranch(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 401, 'Only editors can create branches');
    }

    const body = createBranchSchema.parse(request.body);

    const branch = await prisma.branches.create({
      data: {
        ...body,
        created_by: user?.id || 0,
        display_order: 0,
      },
    });

    const response = branchResponseSchema.parse(branch);
    reply.status(201).send(response);
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request body');
    }
    throw error;
  }
}
