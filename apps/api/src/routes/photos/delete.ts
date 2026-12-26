import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';


export async function deletePhoto(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (editor+)
    if (!['admin', 'editor'].includes(user.role)) {
      throw new ApiError('FORBIDDEN', 403, 'You do not have permission to delete photos');
    }

    const { id } = request.params as { id: string };

    // Verify photo exists (single-family app, no family_id filter)
    const existingPhoto = await prisma.personPhoto.findUnique({
      where: { id },
    });

    if (!existingPhoto) {
      throw new ApiError('NOT_FOUND', 404, 'Photo not found');
    }

    // Delete photo
    await prisma.personPhoto.delete({
      where: { id },
    });

    reply.send({ success: true });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error deleting photo:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to delete photo',
    });
  }
}
