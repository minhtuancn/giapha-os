import { FastifyRequest, FastifyReply } from 'fastify';
import { createPersonSchema, personResponseSchema } from '../../validation/persons';
import { ApiError } from '../../errors';
import { prisma } from "../../lib/prisma";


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

    // Verify branch exists if provided
    if (body.branch_id) {
      const branch = await prisma.branch.findUnique({
        where: { id: body.branch_id },
      });

      if (!branch) {
        throw new ApiError('NOT_FOUND', 404, 'Branch not found');
      }
    }

    // Create person (single-family app, no family_id needed)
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
