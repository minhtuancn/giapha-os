import { FastifyRequest, FastifyReply } from 'fastify';
import { createBranchSchema, branchResponseSchema } from '../../validation/branches.js';
import { ApiError } from '../../errors.js';
import { prisma } from "../../lib/prisma.js";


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

    const body = createBranchSchema.parse(request.body);
    const memberships = await prisma.familyMember.findMany({
      where: { user_id: user.userId },
      select: { family_id: true },
    });
    const familyId = body.family_id ?? (memberships.length === 1 ? memberships[0].family_id : null);
    if (!familyId) {
      throw new ApiError('VALIDATION_ERROR', 400, 'Family ID is required when user belongs to multiple families');
    }
    const membership = memberships.find(({ family_id }) => family_id === familyId);
    if (!membership) {
      throw new ApiError('FORBIDDEN', 403, 'You do not have access to this family');
    }

    const branch = await prisma.branch.create({
      data: {
        name: body.name,
        description: body.description,
        created_by: user.userId,
        family_id: familyId,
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
