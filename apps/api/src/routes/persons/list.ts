import { FastifyRequest, FastifyReply } from 'fastify';
import { listPersonsSchema, personListResponseSchema } from '../../validation/persons.js';
import { ApiError } from '../../errors.js';
import { prisma } from "../../lib/prisma.js";


export async function listPersons(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'Authentication required');
    }

    const query = listPersonsSchema.parse(request.query);
    const { page, limit, search, branch_id, order_by, order_direction } = query;

    const skip = (page - 1) * limit;
    const memberships = await prisma.familyMember.findMany({
      where: { user_id: user.userId },
      select: { family_id: true },
    });
    const familyIds = memberships.map(({ family_id }) => family_id);
    const where: any = { family_id: { in: familyIds } };

    if (branch_id) {
      where.branch_id = branch_id;
    }

    if (search) {
      where.OR = [
        { full_name: { contains: search, mode: 'insensitive' } },
        { other_names: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [persons, total] = await Promise.all([
      prisma.person.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [order_by]: order_direction },
        select: {
          id: true,
          full_name: true,
          gender: true,
          birth_year: true,
          birth_month: true,
          birth_day: true,
          lunar_birth_month: true,
          lunar_birth_day: true,
          death_year: true,
          death_month: true,
          death_day: true,
          is_deceased: true,
          is_in_law: true,
          birth_order: true,
          generation: true,
          other_names: true,
          place_of_birth: true,
          avatar_url: true,
          note: true,
          privacy_level: true,
          branch_id: true,
          created_at: true,
          updated_at: true,
          religion: user?.role === 'admin' || user?.role === 'editor' ? true : false,
          marital_status: user?.role === 'admin' || user?.role === 'editor' ? true : false,
        },
      }),
      prisma.person.count({ where }),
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
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid query parameters');
    }
    throw error;
  }
}
