import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';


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

    // Single-family app: no Family model, no family_id filters.
    // User -> Profile, prisma.user -> prisma.profile

    // Count stats
    const [totalMembers, totalBranches, totalPhotos, customEventCount, familyEventCount, totalPersons] = await Promise.all([
      prisma.profile.count(),
      prisma.branch.count(),
      prisma.personPhoto.count(),
      prisma.customEvent.count(),
      prisma.familyEvent.count(),
      prisma.person.count(),
    ]);

    const totalEvents = customEventCount + familyEventCount;

    // Member stats by role and status
    const membersByRole = await prisma.profile.groupBy({
      by: ['role'],
      _count: {
        id: true,
      },
    });

    const membersByStatus = await prisma.profile.groupBy({
      by: ['account_status'],
      _count: {
        id: true,
      },
    });

    // Activity stats
    const newestMember = await prisma.profile.findFirst({
      select: { created_at: true },
      orderBy: { created_at: 'desc' },
    });

    const lastUpdate = await prisma.profile.findFirst({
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
          event_date: {
            gte: monthStart,
          },
        },
      }),
      prisma.familyEvent.count({
        where: {
          event_date: {
            gte: monthStart,
          },
        },
      }),
      prisma.customEvent.count({
        where: {
          event_date: {
            gte: yearStart,
          },
        },
      }),
      prisma.familyEvent.count({
        where: {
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
      },
      memberStats: {
        active: membersByStatus.find(m => m.account_status === 'active')?._count.id || 0,
        suspended: membersByStatus.find(m => m.account_status === 'suspended')?._count.id || 0,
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
