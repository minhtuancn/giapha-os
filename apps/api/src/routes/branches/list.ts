import { FastifyRequest, FastifyReply } from 'fastify';
import { listBranchesSchema, branchListResponseSchema } from '../../validation/branches';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function listBranches(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const query = listBranchesSchema.parse(request.query);
    const { page, limit, search, order_by, order_direction } = query;

    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {};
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
