import { FastifyRequest, FastifyReply } from 'fastify';
import { listPersonsSchema, personListResponseSchema } from '../../validation/persons';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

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

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User not associated with a family');
    }

    // Build where clause
    const where: any = {
      family_id: userRecord.family_id,
      is_deleted: false,
    };

    if (branch_id) {
      where.branch_id = branch_id;
    }

    if (search) {
      where.OR = [
        { full_name: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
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
          email: true,
          phone: true,
          solar_birthday: true,
          lunar_birthday_month: true,
          lunar_birthday_day: true,
          death_year: true,
          gender: true,
          address: true,
          cccd_id: true,
          is_public: true,
          is_deleted: true,
          branch_id: true,
          family_id: true,
          created_by: true,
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
