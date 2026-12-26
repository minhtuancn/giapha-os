import { FastifyRequest, FastifyReply } from 'fastify';
import { ApiError } from '../../errors.js';
import { prisma } from "../../lib/prisma.js";

interface GenerationStat {
  generation: number;
  count: number;
  living: number;
  deceased: number;
}

interface BranchStat {
  branch_id: string;
  branch_name: string;
  count: number;
}

interface AgeStats {
  oldest_living: { name: string; birth_year: number } | null;
  youngest: { name: string; birth_year: number } | null;
  average_lifespan: number | null;
}

export async function getStats(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'Authentication required');
    }

    // Fetch all data in parallel — single round-trip per table
    const [persons, branches, totalRelationships, totalGraves] = await Promise.all([
      prisma.person.findMany({
        select: {
          id: true,
          full_name: true,
          gender: true,
          birth_year: true,
          death_year: true,
          is_deceased: true,
          generation: true,
          branch_id: true,
        },
      }),
      prisma.branch.findMany({
        select: {
          id: true,
          name: true,
        },
      }),
      prisma.relationship.count(),
      prisma.graveRecord.count(),
    ]);

    const total = persons.length;

    // Living / deceased
    const living = persons.filter((p) => !p.is_deceased);
    const deceased = persons.filter((p) => p.is_deceased);
    const totalLiving = living.length;
    const totalDeceased = deceased.length;

    // Gender counts
    const totalMale = persons.filter((p) => p.gender === 'male').length;
    const totalFemale = persons.filter((p) => p.gender === 'female').length;
    const totalUnknownGender = total - totalMale - totalFemale;

    // By generation
    const genMap = new Map<number, { count: number; living: number; deceased: number }>();
    for (const p of persons) {
      if (p.generation != null) {
        const entry = genMap.get(p.generation) ?? { count: 0, living: 0, deceased: 0 };
        entry.count++;
        if (p.is_deceased) {
          entry.deceased++;
        } else {
          entry.living++;
        }
        genMap.set(p.generation, entry);
      }
    }
    const byGeneration: GenerationStat[] = Array.from(genMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([generation, stats]) => ({ generation, ...stats }));

    // By branch
    const branchCountMap = new Map<string, number>();
    for (const p of persons) {
      if (p.branch_id) {
        branchCountMap.set(p.branch_id, (branchCountMap.get(p.branch_id) ?? 0) + 1);
      }
    }
    const _branchNameMap = new Map(branches.map((b) => [b.id, b.name]));
    const byBranch: BranchStat[] = branches.map((b) => ({
      branch_id: b.id,
      branch_name: b.name,
      count: branchCountMap.get(b.id) ?? 0,
    })).sort((a, b) => b.count - a.count);

    // Age stats
    const _currentYear = new Date().getFullYear();

    // Oldest living person (with birth_year, not deceased)
    let oldestLiving: AgeStats['oldest_living'] = null;
    const livingWithBirth = living.filter((p) => p.birth_year != null);
    if (livingWithBirth.length > 0) {
      const oldest = livingWithBirth.reduce((prev, curr) =>
        curr.birth_year! < prev.birth_year! ? curr : prev
      );
      oldestLiving = { name: oldest.full_name, birth_year: oldest.birth_year! };
    }

    // Youngest person (with birth_year, any status)
    let youngest: AgeStats['youngest'] = null;
    const allWithBirth = persons.filter((p) => p.birth_year != null);
    if (allWithBirth.length > 0) {
      const young = allWithBirth.reduce((prev, curr) =>
        curr.birth_year! > prev.birth_year! ? curr : prev
      );
      youngest = { name: young.full_name, birth_year: young.birth_year! };
    }

    // Average lifespan of deceased with both birth and death years
    let averageLifespan: number | null = null;
    const deceasedWithBothYears = deceased.filter(
      (p) => p.birth_year != null && p.death_year != null
    );
    if (deceasedWithBothYears.length > 0) {
      const totalLifespan = deceasedWithBothYears.reduce(
        (sum, p) => sum + (p.death_year! - p.birth_year!),
        0
      );
      averageLifespan = Math.round((totalLifespan / deceasedWithBothYears.length) * 10) / 10;
    }

    reply.send({
      total_persons: total,
      total_living: totalLiving,
      total_deceased: totalDeceased,
      total_male: totalMale,
      total_female: totalFemale,
      total_branches: branches.length,
      total_relationships: totalRelationships,
      total_graves: totalGraves,
      by_generation: byGeneration,
      by_branch: byBranch,
      by_gender: {
        male: totalMale,
        female: totalFemale,
        unknown: totalUnknownGender,
      },
      age_stats: {
        oldest_living: oldestLiving,
        youngest,
        average_lifespan: averageLifespan,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw error;
  }
}
