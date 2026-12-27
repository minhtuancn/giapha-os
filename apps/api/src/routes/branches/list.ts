import { FastifyRequest, FastifyReply } from 'fastify';
import { listBranchesSchema, branchListResponseSchema } from '../../validation/branches.js';
import { ApiError } from '../../errors.js';
import { prisma } from "../../lib/prisma.js";


export async function listBranches(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'Authentication required');
    }

    const query = listBranchesSchema.parse(request.query);
    const { page, limit, search, order_by, order_direction } = query;

    const skip = (page - 1) * limit;
    const memberships = await prisma.familyMember.findMany({
      where: { user_id: user.userId },
      select: { family_id: true },
    });
    const where: any = {
      family_id: { in: memberships.map(({ family_id }) => family_id) },
    };
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { description: { contains: search } },
      ];
    }

    const [branches, total] = await Promise.all([
      prisma.branch.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [order_by]: order_direction },
      }),
      prisma.branch.count({ where }),
    ]);

    const response = branchListResponseSchema.parse({
      branches,
      total,
      page,
      limit,
      hasMore: skip + limit < total,
    });

    reply.send(response);
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid query parameters');
    }
    throw error;
  }
}
