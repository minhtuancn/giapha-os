import { FastifyRequest, FastifyReply } from 'fastify';
import { createPersonSchema, personResponseSchema } from '../../validation/persons.js';
import { ApiError } from '../../errors.js';
import { prisma } from "../../lib/prisma.js";


export async function createPerson(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 401, 'Only editors can create persons');
    }

    const body = createPersonSchema.parse(request.body);
    const branch = body.branch_id
      ? await prisma.branch.findUnique({
          where: { id: body.branch_id },
          select: { id: true, family_id: true },
        })
      : null;

    if (body.branch_id && !branch?.family_id) {
      throw new ApiError('NOT_FOUND', 404, 'Branch not found');
    }

    if (branch?.family_id) {
      const membership = await prisma.familyMember.findUnique({
        where: { family_id_user_id: { family_id: branch.family_id, user_id: user.userId } },
      });
      if (!membership) {
        throw new ApiError('FORBIDDEN', 403, 'You do not have access to this family');
      }
    }

    const person = await prisma.person.create({
      data: {
        full_name: body.full_name,
        gender: body.gender || 'other',
        birth_year: body.birth_year,
        birth_month: body.birth_month,
        birth_day: body.birth_day,
        lunar_birth_month: body.lunar_birth_month,
        lunar_birth_day: body.lunar_birth_day,
        death_year: body.death_year,
        death_month: body.death_month,
        death_day: body.death_day,
        is_deceased: body.is_deceased,
        is_in_law: body.is_in_law,
        birth_order: body.birth_order,
        generation: body.generation,
        other_names: body.other_names,
        place_of_birth: body.place_of_birth,
        note: body.note,
        religion: body.religion,
        marital_status: body.marital_status,
        privacy_level: body.privacy_level,
        branch_id: body.branch_id,
        family_id: branch?.family_id,
      },
    });

    const response = personResponseSchema.parse(person);
    reply.status(201).send(response);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request body');
    }
    throw error;
  }
}
