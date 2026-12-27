import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';


export async function deleteGrave(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (admin only)
    if (user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'Only admins can delete grave records');
    }

    const { id } = request.params as { id: string };

    // Verify grave exists
    const existingGrave = await prisma.graveRecord.findUnique({
      where: { id },
    });

    if (!existingGrave) {
      throw new ApiError('NOT_FOUND', 404, 'Grave record not found');
    }

    // Delete related records first (CASCADE should handle this, but be safe)
    await prisma.gravePhoto.deleteMany({
      where: { grave_id: id },
    });

    await prisma.graveEvent.deleteMany({
      where: { grave_id: id },
    });

    // Delete the grave record
    await prisma.graveRecord.delete({
      where: { id },
    });

    reply.status(204).send();
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error deleting grave:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to delete grave record',
    });
  }
}
