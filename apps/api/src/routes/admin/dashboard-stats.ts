import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';

const prisma = new PrismaClient();

export async function getDashboardStats(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (admin only)
    if (user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'Only admins can view dashboard stats');
    }

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User does not belong to a family');
    }

    const familyId = userRecord.family_id;

    // Get family info
    const family = await prisma.family.findUnique({
      where: { id: familyId },
      select: { created_at: true, updated_at: true },
    });

    // Count stats
    const [totalMembers, totalBranches, totalPhotos, customEventCount, familyEventCount, totalPersons] = await Promise.all([
      prisma.user.count({
        where: { family_id: familyId },
      }),
      prisma.branch.count({
        where: { family_id: familyId },
      }),
      prisma.personPhoto.count({
        where: {
          person: {
            family_id: familyId,
          },
        },
      }),
      prisma.customEvent.count({
        where: { family_id: familyId },
      }),
      prisma.familyEvent.count({
        where: { family_id: familyId },
      }),
      prisma.person.count({
        where: { branch: { family_id: familyId } },
      }),
    ]);

    const totalEvents = customEventCount + familyEventCount;

    // Member stats by role and status
    const membersByRole = await prisma.user.groupBy({
      by: ['role'],
      where: { family_id: familyId },
      _count: {
        id: true,
      },
    });

    const membersByStatus = await prisma.user.groupBy({
      by: ['account_status'],
      where: { family_id: familyId },
      _count: {
        id: true,
      },
    });

    // Activity stats
    const newestMember = await prisma.user.findFirst({
      where: { family_id: familyId },
      select: { created_at: true },
      orderBy: { created_at: 'desc' },
    });

    const lastUpdate = await prisma.user.findFirst({
      where: { family_id: familyId },
      select: { updated_at: true },
      orderBy: { updated_at: 'desc' },
    });

    // Events this month and year
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const yearStart = new Date(now.getFullYear(), 0, 1);

    const [customEventsMonth, familyEventsMonth, customEventsYear, familyEventsYear] = await Promise.all([
      prisma.customEvent.count({
        where: {
          family_id: familyId,
          event_date: {
            gte: monthStart,
          },
        },
      }),
      prisma.familyEvent.count({
        where: {
          family_id: familyId,
          event_date: {
            gte: monthStart,
          },
        },
      }),
      prisma.customEvent.count({
        where: {
          family_id: familyId,
          event_date: {
            gte: yearStart,
          },
        },
      }),
      prisma.familyEvent.count({
        where: {
          family_id: familyId,
          event_date: {
            gte: yearStart,
          },
        },
      }),
    ]);

    const eventsThisMonth = customEventsMonth + familyEventsMonth;
    const eventsThisYear = customEventsYear + familyEventsYear;

    reply.send({
      familyStats: {
        total_members: totalMembers,
        total_branches: totalBranches,
        total_photos: totalPhotos,
        total_events: totalEvents,
        total_persons: totalPersons,
        created_at: family?.created_at,
        updated_at: family?.updated_at,
      },
      memberStats: {
        active: membersByStatus.find(m => m.account_status === 'active')?._count.id || 0,
        suspended: membersByStatus.find(m => m.account_status === 'suspended')?._count.id || 0,
        deleted: membersByStatus.find(m => m.account_status === 'deleted')?._count.id || 0,
        by_role: {
          admin: membersByRole.find(m => m.role === 'admin')?._count.id || 0,
          editor: membersByRole.find(m => m.role === 'editor')?._count.id || 0,
          member: membersByRole.find(m => m.role === 'member')?._count.id || 0,
        },
      },
      activityStats: {
        events_this_month: eventsThisMonth,
        events_this_year: eventsThisYear,
        newest_member: newestMember?.created_at || null,
        last_update: lastUpdate?.updated_at || null,
      },
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error getting dashboard stats:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to get dashboard stats',
    });
  }
}
