import { FastifyRequest, FastifyReply } from 'fastify';
import { ApiError } from '../../errors';
import { prisma } from "../../lib/prisma";


export async function getStats(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'Authentication required');
    }

    // Single-family app: no family_id filters needed
    // is_deleted removed from Person; from_person -> personA relation
    const [totalPersons, totalBranches, totalRelationships] = await Promise.all([
      prisma.person.count(),
      prisma.branch.count(),
      prisma.relationship.count(),
    ]);

    reply.send({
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
