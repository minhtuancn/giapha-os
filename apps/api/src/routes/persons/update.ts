import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { updatePersonSchema, personResponseSchema } from '../../validation/persons.js';
import { ApiError } from '../../errors.js';
import { prisma } from "../../lib/prisma.js";


const paramsSchema = z.object({
  id: z.string(),
});

export async function updatePerson(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 401, 'Only editors can update persons');
    }

    const { id } = paramsSchema.parse(request.params);
    const body = updatePersonSchema.parse(request.body);

    // Verify person exists in a family the user can access.
    const person = await prisma.person.findFirst({
      where: {
        id,
        family: { members: { some: { user_id: user.userId } } },
      },
    });

    if (!person) {
      throw new ApiError('NOT_FOUND', 404, 'Person not found');
    }

    // Build update data
    const updateData: any = {};
    if (body.full_name !== undefined) updateData.full_name = body.full_name;
    if (body.gender !== undefined) updateData.gender = body.gender;
    if (body.birth_year !== undefined) updateData.birth_year = body.birth_year;
    if (body.birth_month !== undefined) updateData.birth_month = body.birth_month;
    if (body.birth_day !== undefined) updateData.birth_day = body.birth_day;
    if (body.lunar_birth_month !== undefined) updateData.lunar_birth_month = body.lunar_birth_month;
    if (body.lunar_birth_day !== undefined) updateData.lunar_birth_day = body.lunar_birth_day;
    if (body.death_year !== undefined) updateData.death_year = body.death_year;
    if (body.death_month !== undefined) updateData.death_month = body.death_month;
    if (body.death_day !== undefined) updateData.death_day = body.death_day;
    if (body.is_deceased !== undefined) updateData.is_deceased = body.is_deceased;
    if (body.is_in_law !== undefined) updateData.is_in_law = body.is_in_law;
    if (body.birth_order !== undefined) updateData.birth_order = body.birth_order;
    if (body.generation !== undefined) updateData.generation = body.generation;
    if (body.other_names !== undefined) updateData.other_names = body.other_names;
    if (body.place_of_birth !== undefined) updateData.place_of_birth = body.place_of_birth;
    if (body.note !== undefined) updateData.note = body.note;
    if (body.religion !== undefined) updateData.religion = body.religion;
    if (body.marital_status !== undefined) updateData.marital_status = body.marital_status;
    if (body.privacy_level !== undefined) updateData.privacy_level = body.privacy_level;
    if (body.branch_id !== undefined && body.branch_id !== null) {
      const branch = await prisma.branch.findUnique({
        where: { id: body.branch_id },
        select: { family_id: true },
      });
      if (!branch?.family_id) throw new ApiError('NOT_FOUND', 404, 'Branch not found');
      const membership = await prisma.familyMember.findUnique({
        where: { family_id_user_id: { family_id: branch.family_id, user_id: user.userId } },
      });
      if (!membership || branch.family_id !== person.family_id) {
        throw new ApiError('FORBIDDEN', 403, 'You do not have access to this family');
      }
      updateData.branch_id = body.branch_id;
      updateData.family_id = branch.family_id;
    }

    const updated = await prisma.person.update({
      where: { id },
      data: updateData,
    });

    const response = personResponseSchema.parse(updated);
    reply.send(response);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request body');
    }
    throw error;
  }
}
