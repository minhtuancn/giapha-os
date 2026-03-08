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

    const where = {
      deleted_at: null,
      ...(search ? {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      } : {}),
    };

    const [branches, total] = await Promise.all([
      prisma.branches.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [order_by]: order_direction },
      }),
      prisma.branches.count({ where }),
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
