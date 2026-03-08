import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { updateEventSchema } from '../../validation/events.js';

const prisma = new PrismaClient();

export async function updateEvent(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (editor+)
    if (!['admin', 'editor'].includes(user.role)) {
      throw new ApiError('FORBIDDEN', 403, 'You do not have permission to update events');
    }

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User does not belong to a family');
    }

    const { id } = request.params as { id: string };

    // Validate request body
    const body = updateEventSchema.parse(request.body);

    // Try to find and update CustomEvent first
    const customEvent = await prisma.customEvent.findFirst({
      where: {
        id,
        family_id: userRecord.family_id,
      },
    });

    if (customEvent) {
      const updated = await prisma.customEvent.update({
        where: { id },
        data: {
          ...(body.title !== undefined && { title: body.title }),
          ...(body.description !== undefined && { description: body.description || null }),
          ...(body.event_date !== undefined && { event_date: body.event_date }),
          ...(body.event_type !== undefined && { event_type: body.event_type }),
        },
      });

      return reply.send({
        id: updated.id,
        title: updated.title,
        description: updated.description,
        event_date: updated.event_date,
        event_type: updated.event_type,
        person_id: updated.person_id,
        family_id: updated.family_id,
        branch_id: updated.branch_id,
        created_by: updated.created_by,
        created_at: updated.created_at,
        updated_at: updated.updated_at,
      });
    }

    // Try to find and update FamilyEvent
    const familyEvent = await prisma.familyEvent.findFirst({
      where: {
        id,
        family_id: userRecord.family_id,
      },
    });

    if (familyEvent) {
      const updated = await prisma.familyEvent.update({
        where: { id },
        data: {
          ...(body.title !== undefined && { title: body.title }),
          ...(body.description !== undefined && { description: body.description || null }),
          ...(body.event_date !== undefined && { event_date: body.event_date }),
          ...(body.event_type !== undefined && { event_type: body.event_type }),
        },
      });

      return reply.send({
        id: updated.id,
        title: updated.title,
        description: updated.description,
        event_date: updated.event_date,
        event_type: updated.event_type,
        person_id: null,
        family_id: updated.family_id,
        branch_id: null,
        created_by: undefined,
        created_at: updated.created_at,
        updated_at: updated.updated_at,
      });
    }

    // Event not found
    throw new ApiError('NOT_FOUND', 404, 'Event not found');
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error updating event:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to update event',
    });
  }
}
