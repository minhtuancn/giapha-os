import { FastifyRequest, FastifyReply } from 'fastify';
import { statsResponseSchema } from '../../validation/settings';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function getStats(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    // Fetch all counts in parallel
    const [totalMembers, totalRelationships, totalBranches, totalEvents] = await Promise.all([
      prisma.persons.count({ where: { deleted_at: null } }),
      prisma.relationships.count({ where: { deleted_at: null } }),
      prisma.branches.count({ where: { deleted_at: null } }),
      prisma.family_events.count({ where: { deleted_at: null } }),
    ]);

    // Gender distribution
    const genderStats = await prisma.persons.groupBy({
      by: ['gender'],
      where: { deleted_at: null },
      _count: true,
    });

    const members_by_gender = genderStats.reduce((acc, g) => {
      acc[g.gender || 'Unknown'] = g._count;
      return acc;
    }, {} as Record<string, number>);

    // Generation distribution
    const generationStats = await prisma.persons.groupBy({
      by: ['generation'],
      where: { deleted_at: null },
      _count: true,
    });

    const members_by_generation = generationStats.reduce((acc, g) => {
      acc[(g.generation || 0).toString()] = g._count;
      return acc;
    }, {} as Record<string, number>);

    // Branch distribution
    const branchStats = await prisma.persons.groupBy({
      by: ['branch_id'],
      where: { deleted_at: null },
      _count: true,
    });

    const members_by_branch = branchStats.reduce((acc, b) => {
      acc[(b.branch_id || 0).toString()] = b._count;
      return acc;
    }, {} as Record<string, number>);

    const stats = {
      total_members: totalMembers,
      total_relationships: totalRelationships,
      total_branches: totalBranches,
      total_events: totalEvents,
      members_by_gender,
      members_by_generation,
      members_by_branch,
      average_family_size: totalMembers > 0 ? totalBranches > 0 ? totalMembers / totalBranches : totalMembers : 0,
      tree_depth: 0, // Would need recursive calculation
      oldest_member: null,
      youngest_member: null,
      last_update: new Date().toISOString(),
    };

    const response = statsResponseSchema.parse(stats);
    reply.send(response);
  } catch (error) {
    throw new ApiError('INTERNAL_ERROR', 500, 'Failed to retrieve statistics');
  }
}
