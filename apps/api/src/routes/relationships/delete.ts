import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const paramsSchema = z.object({
  id: z.string(),
});

export async function deleteRelationship(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 401, 'Only editors can delete relationships');
    }

    const { id } = paramsSchema.parse(request.params);

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User not associated with a family');
    }

    // Verify relationship exists
    const relationship = await prisma.relationship.findUnique({
      where: { id },
      include: { from_person: true, to_person: true },
    });

    if (!relationship) {
      throw new ApiError('NOT_FOUND', 404, 'Relationship not found');
    }

    // Verify persons belong to family
    if (relationship.from_person.family_id !== userRecord.family_id || relationship.to_person.family_id !== userRecord.family_id) {
      throw new ApiError('FORBIDDEN', 403, 'No access to this relationship');
    }

    // Delete
    await prisma.relationship.delete({
      where: { id },
    });

    reply.send({ success: true, message: 'Relationship deleted successfully' });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request parameters');
    }
    throw error;
  }
}
