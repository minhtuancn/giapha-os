import { FastifyRequest, FastifyReply } from 'fastify';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function getStats(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'Authentication required');
    }

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User not associated with a family');
    }

    // Get statistics
    const [totalPersons, totalBranches, totalRelationships] = await Promise.all([
      prisma.person.count({
        where: {
          family_id: userRecord.family_id,
          is_deleted: false,
        },
      }),
      prisma.branch.count({
        where: {
          family_id: userRecord.family_id,
        },
      }),
      prisma.relationship.count({
        where: {
          from_person: {
            family_id: userRecord.family_id,
          },
        },
      }),
    ]);

    reply.send({
      family_id: userRecord.family_id,
      total_persons: totalPersons,
      total_branches: totalBranches,
      total_relationships: totalRelationships,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw error;
  }
}
