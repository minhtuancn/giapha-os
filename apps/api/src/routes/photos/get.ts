import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';


export async function getPhoto(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    const { id } = request.params as { id: string };

    // Get photo (single-family app, no family_id filter)
    const photo = await prisma.personPhoto.findUnique({
      where: { id },
    });

    if (!photo) {
      throw new ApiError('NOT_FOUND', 404, 'Photo not found');
    }

    // url -> storage_path, year removed, is_avatar removed
    reply.send({
      id: photo.id,
      person_id: photo.person_id,
      storage_path: photo.storage_path,
      caption: photo.caption,
      uploaded_by: photo.uploaded_by,
      created_at: photo.created_at,
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error getting photo:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to get photo',
    });
  }
}
