import { FastifyRequest, FastifyReply } from 'fastify';
import { createPersonSchema, personResponseSchema } from '../../validation/persons';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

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

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User not associated with a family');
    }

    // Verify branch exists and belongs to family
    const branch = await prisma.branch.findUnique({
      where: { id: body.branch_id },
    });

    if (!branch || branch.family_id !== userRecord.family_id) {
      throw new ApiError('NOT_FOUND', 404, 'Branch not found or does not belong to family');
    }

    // Create person
    const person = await prisma.person.create({
      data: {
        full_name: body.full_name,
        email: body.email,
        phone: body.phone,
        solar_birthday: body.solar_birthday,
        lunar_birthday_month: body.lunar_birthday_month,
        lunar_birthday_day: body.lunar_birthday_day,
        death_year: body.death_year,
        gender: body.gender,
        religion: body.religion,
        marital_status: body.marital_status,
        address: body.address,
        cccd_id: body.cccd_id,
        branch_id: body.branch_id,
        family_id: userRecord.family_id,
        created_by: user.userId,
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
