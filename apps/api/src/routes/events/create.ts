import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';
import { createEventSchema } from '../../validation/events.js';


export async function createEvent(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (editor+)
    if (!['admin', 'editor'].includes(user.role)) {
      throw new ApiError('FORBIDDEN', 403, 'You do not have permission to create events');
    }

    // Validate request body
    const body = createEventSchema.parse(request.body);

    // If person_id is provided, create CustomEvent
    if (body.person_id) {
      // Verify person exists
      const person = await prisma.person.findUnique({
        where: { id: body.person_id },
        select: { branch_id: true },
      });

      if (!person) {
        throw new ApiError('NOT_FOUND', 404, 'Person not found');
      }

      // CustomEvent: title -> name, description -> content, no family_id, no event_type
      const event = await prisma.customEvent.create({
        data: {
          person_id: body.person_id,
          name: body.title,
          content: body.description || null,
          event_date: body.event_date,
          branch_id: body.branch_id || person.branch_id || null,
          created_by: user.userId,
        },
      });

      return reply.status(201).send({
        id: event.id,
        name: event.name,
        content: event.content,
        event_date: event.event_date,
        person_id: event.person_id,
        branch_id: event.branch_id,
        created_by: event.created_by,
        created_at: event.created_at,
        updated_at: event.updated_at,
      });
    }

    // Otherwise create FamilyEvent (no family_id field)
    const event = await prisma.familyEvent.create({
      data: {
        title: body.title,
        description: body.description || null,
        event_date: body.event_date,
        event_type: body.event_type || 'other',
        created_by: user.userId,
      },
    });

    reply.status(201).send({
      id: event.id,
      title: event.title,
      description: event.description,
      event_date: event.event_date,
      event_type: event.event_type,
      person_id: null,
      branch_id: event.branch_id,
      created_by: event.created_by,
      created_at: event.created_at,
      updated_at: event.updated_at,
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error creating event:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to create event',
    });
  }
}
