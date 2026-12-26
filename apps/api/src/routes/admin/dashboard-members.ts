import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';
import { listAdminMembersQuerySchema } from '../../validation/admin.js';


export async function listAdminMembers(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (admin only)
    if (user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'Only admins can view member list');
    }

    // Parse and validate query params
    const query = listAdminMembersQuerySchema.parse(request.query);
    const skip = (query.page - 1) * query.limit;

    const familyMemberships = await prisma.familyMember.findMany({
      where: { user_id: user.userId },
      select: { family_id: true },
    });
    const familyIds = familyMemberships.map(({ family_id }) => family_id);
    const memberMemberships = familyIds.length
      ? await prisma.familyMember.findMany({
          where: { family_id: { in: familyIds } },
          select: { user_id: true },
        })
      : [];
    const memberIds = memberMemberships.map(({ user_id }) => user_id);
    const where: any = { id: { in: memberIds } };

    if (query.role) {
      where.role = query.role;
    }

    if (query.status) {
      where.account_status = query.status;
    }

    // Fetch members from profiles table
    const [members, total] = await Promise.all([
      prisma.profile.findMany({
        where,
        skip,
        take: query.limit,
        select: {
          id: true,
          role: true,
          is_active: true,
          account_status: true,
          phone_number: true,
          linked_person_id: true,
          created_at: true,
          updated_at: true,
        },
        orderBy: { created_at: 'desc' },
      }),
      prisma.profile.count({ where }),
    ]);

    reply.send({
      members: members.map(m => ({
        id: m.id,
        // Email and full name are not part of this profile query.
        role: m.role,
        is_active: m.is_active,
        account_status: m.account_status,
        phone_number: m.phone_number,
        linked_person_id: m.linked_person_id,
        created_at: m.created_at,
        updated_at: m.updated_at,
      })),
      total,
      page: query.page,
      pageSize: query.limit,
      hasMore: query.page * query.limit < total,
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error listing admin members:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to list members',
    });
  }
}
