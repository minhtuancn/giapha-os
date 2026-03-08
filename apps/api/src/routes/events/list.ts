import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { listEventsQuerySchema } from '../../validation/events.js';

const prisma = new PrismaClient();

export async function listEvents(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User does not belong to a family');
    }

    // Parse and validate query params
    const query = listEventsQuerySchema.parse(request.query);
    const skip = (query.page - 1) * query.limit;

    // Build where clause for CustomEvent
    const customEventWhere: any = {
      family_id: userRecord.family_id,
    };

    if (query.person_id) {
      customEventWhere.person_id = query.person_id;
    }

    if (query.event_type) {
      customEventWhere.event_type = query.event_type;
    }

    if (query.from_date || query.to_date) {
      customEventWhere.event_date = {};
      if (query.from_date) {
        customEventWhere.event_date.gte = query.from_date;
      }
      if (query.to_date) {
        customEventWhere.event_date.lte = query.to_date;
      }
    }

    // Build where clause for FamilyEvent
    const familyEventWhere: any = {
      family_id: userRecord.family_id,
    };

    if (query.event_type) {
      familyEventWhere.event_type = query.event_type;
    }

    if (query.from_date || query.to_date) {
      familyEventWhere.event_date = {};
      if (query.from_date) {
        familyEventWhere.event_date.gte = query.from_date;
      }
      if (query.to_date) {
        familyEventWhere.event_date.lte = query.to_date;
      }
    }

    // Fetch both event types
    const [customEvents, familyEvents, customTotal, familyTotal] = await Promise.all([
      prisma.customEvent.findMany({
        where: customEventWhere,
        orderBy: { event_date: 'desc' },
      }),
      prisma.familyEvent.findMany({
        where: familyEventWhere,
        orderBy: { event_date: 'desc' },
      }),
      prisma.customEvent.count({ where: customEventWhere }),
      prisma.familyEvent.count({ where: familyEventWhere }),
    ]);

    // Merge and sort events
    const allEvents = [
      ...customEvents.map(e => ({
        id: e.id,
        title: e.title,
        description: e.description,
        event_date: e.event_date,
        event_type: e.event_type,
        person_id: e.person_id,
        family_id: e.family_id,
        branch_id: e.branch_id,
        created_by: e.created_by,
        created_at: e.created_at,
        updated_at: e.updated_at,
      })),
      ...familyEvents.map(e => ({
        id: e.id,
        title: e.title,
        description: e.description,
        event_date: e.event_date,
        event_type: e.event_type,
        person_id: null,
        family_id: e.family_id,
        branch_id: null,
        created_by: undefined,
        created_at: e.created_at,
        updated_at: e.updated_at,
      })),
    ].sort((a, b) => new Date(b.event_date).getTime() - new Date(a.event_date).getTime());

    // Apply pagination
    const paginatedEvents = allEvents.slice(skip, skip + query.limit);
    const total = customTotal + familyTotal;

    reply.send({
      events: paginatedEvents,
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
    console.error('Error listing events:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to list events',
    });
  }
}
