import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { updatePersonSchema, personResponseSchema } from '../../validation/persons';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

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

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User not associated with a family');
    }

    // Verify person exists and belongs to family
    const person = await prisma.person.findUnique({
      where: { id },
    });

    if (!person || person.is_deleted) {
      throw new ApiError('NOT_FOUND', 404, 'Person not found');
    }

    if (person.family_id !== userRecord.family_id) {
      throw new ApiError('FORBIDDEN', 403, 'No access to this person');
    }

    // Build update data
    const updateData: any = {};
    if (body.full_name !== undefined) updateData.full_name = body.full_name;
    if (body.email !== undefined) updateData.email = body.email;
    if (body.phone !== undefined) updateData.phone = body.phone;
    if (body.solar_birthday !== undefined) updateData.solar_birthday = body.solar_birthday;
    if (body.lunar_birthday_month !== undefined) updateData.lunar_birthday_month = body.lunar_birthday_month;
    if (body.lunar_birthday_day !== undefined) updateData.lunar_birthday_day = body.lunar_birthday_day;
    if (body.death_year !== undefined) updateData.death_year = body.death_year;
    if (body.gender !== undefined) updateData.gender = body.gender;
    if (body.religion !== undefined) updateData.religion = body.religion;
    if (body.marital_status !== undefined) updateData.marital_status = body.marital_status;
    if (body.address !== undefined) updateData.address = body.address;
    if (body.cccd_id !== undefined) updateData.cccd_id = body.cccd_id;
    if (body.branch_id !== undefined) updateData.branch_id = body.branch_id;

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
