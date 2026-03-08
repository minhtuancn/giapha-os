import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';

const prisma = new PrismaClient();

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

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User does not belong to a family');
    }

    const { id } = request.params as { id: string };

    // Try to delete CustomEvent first
    const customEvent = await prisma.customEvent.findFirst({
      where: {
        id,
        family_id: userRecord.family_id,
      },
    });

    if (customEvent) {
      await prisma.customEvent.delete({
        where: { id },
      });
      return reply.send({ success: true });
    }

    // Try to delete FamilyEvent
    const familyEvent = await prisma.familyEvent.findFirst({
      where: {
        id,
        family_id: userRecord.family_id,
      },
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
