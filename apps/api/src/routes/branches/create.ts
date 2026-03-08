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

    if (!user.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User ID not found in token');
    }

    // Get user's family_id
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User is not associated with a family');
    }

    const body = createBranchSchema.parse(request.body);

    const branch = await prisma.branch.create({
      data: {
        name: body.name,
        description: body.description,
        family_id: userRecord.family_id,
        created_by: user.userId,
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
