import { FastifyRequest, FastifyReply } from 'fastify';
import { Prisma } from '@prisma/client';
import { listPersonsSchema, personListResponseSchema } from '../../validation/persons';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function listPersons(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    // Validate query params
    const query = listPersonsSchema.parse(request.query);
    const { page, limit, search, branch_id, generation, order_by, order_direction } = query;

    // Calculate skip
    const skip = (page - 1) * limit;

    // Build where clause
    const where: Prisma.PersonsWhereInput = {
      deleted_at: null, // Exclude soft-deleted
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (branch_id) {
      where.branch_id = branch_id;
    }

    if (generation !== undefined) {
      where.generation = generation;
    }

    // Build order by
    const orderBy: Record<string, Prisma.SortOrder> = {};
    const field = order_by as 'name' | 'birth_date' | 'created_at';
    orderBy[field] = order_direction === 'asc' ? 'asc' : 'desc';

    // Fetch persons
    const [persons, total] = await Promise.all([
      prisma.persons.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          birth_date: true,
          death_date: true,
          gender: true,
          avatar_url: true,
          branch_id: true,
          generation: true,
          created_at: true,
          updated_at: true,
          deleted_at: true,
          // Private fields not included in list (only in detail view)
        },
      }),
      prisma.persons.count({ where }),
    ]);

    const response = personListResponseSchema.parse({
      persons,
      total,
      page,
      limit,
      hasMore: skip + limit < total,
    });

    reply.send(response);
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid query parameters', { details: error });
    }
    throw error;
  }
}
