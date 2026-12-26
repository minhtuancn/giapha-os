import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';
import { listEventsQuerySchema } from '../../validation/events.js';


export async function listEvents(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Parse and validate query params
    const query = listEventsQuerySchema.parse(request.query);
    const skip = (query.page - 1) * query.limit;

    // Build where clause for CustomEvent (single-family app, no family_id)
    const customEventWhere: any = {};

    if (query.person_id) {
      customEventWhere.person_id = query.person_id;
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

    // Build where clause for FamilyEvent (no family_id)
    const familyEventWhere: any = {};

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
    // CustomEvent uses name/content; FamilyEvent uses title/description
    const allEvents = [
      ...customEvents.map(e => ({
        id: e.id,
        name: e.name,
        content: e.content,
        event_date: e.event_date,
        person_id: e.person_id,
        branch_id: e.branch_id,
        created_by: e.created_by,
        created_at: e.created_at,
        updated_at: e.updated_at,
        source: 'custom' as const,
      })),
      ...familyEvents.map(e => ({
        id: e.id,
        name: e.title,
        content: e.description,
        event_date: e.event_date,
        person_id: null,
        branch_id: e.branch_id,
        created_by: e.created_by,
        created_at: e.created_at,
        updated_at: e.updated_at,
        source: 'family' as const,
      })),
    ].sort((a, b) => {
      const dateA = a.event_date ? new Date(a.event_date).getTime() : 0;
      const dateB = b.event_date ? new Date(b.event_date).getTime() : 0;
      return dateB - dateA;
    });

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
