import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';


export async function deleteEvent(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (editor+)
    if (!['admin', 'editor'].includes(user.role)) {
      throw new ApiError('FORBIDDEN', 403, 'You do not have permission to delete events');
    }

    const { id } = request.params as { id: string };

    // Try to delete CustomEvent first (no family_id filter)
    const customEvent = await prisma.customEvent.findUnique({
      where: { id },
    });

    if (customEvent) {
      await prisma.customEvent.delete({
        where: { id },
      });
      return reply.send({ success: true });
    }

    // Try to delete FamilyEvent (no family_id filter)
    const familyEvent = await prisma.familyEvent.findUnique({
      where: { id },
    });

    if (familyEvent) {
      await prisma.familyEvent.delete({
        where: { id },
      });
      return reply.send({ success: true });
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
    console.error('Error deleting event:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to delete event',
    });
  }
}
