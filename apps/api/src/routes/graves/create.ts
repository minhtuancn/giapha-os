import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { createGraveSchema } from '../../validation/graves.js';

const prisma = new PrismaClient();

export async function createGrave(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (editor+)
    if (!['admin', 'editor'].includes(user.role)) {
      throw new ApiError('FORBIDDEN', 403, 'You do not have permission to create grave records');
    }

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User does not belong to a family');
    }

    // Validate request body
    const body = createGraveSchema.parse(request.body);

    // Verify person exists and belongs to family
    const person = await prisma.person.findFirst({
      where: { id: body.person_id, family_id: userRecord.family_id },
      select: { id: true },
    });

    if (!person) {
      throw new ApiError('NOT_FOUND', 404, 'Person not found in your family');
    }

    // Check if grave record already exists for this person
    const existingGrave = await prisma.graveRecord.findUnique({
      where: { person_id: body.person_id },
    });

    if (existingGrave) {
      throw new ApiError('CONFLICT', 409, 'Grave record already exists for this person');
    }

    // Create grave record
    const grave = await prisma.graveRecord.create({
      data: {
        person_id: body.person_id,
        cemetery_name: body.cemetery_name || null,
        tomb_number: body.tomb_number || null,
        latitude: body.latitude || null,
        longitude: body.longitude || null,
        notes: body.notes || null,
        panorama_url: body.panorama_url || null,
      },
    });

    reply.status(201).send({
      id: grave.id,
      person_id: grave.person_id,
      cemetery_name: grave.cemetery_name,
      tomb_number: grave.tomb_number,
      latitude: grave.latitude,
      longitude: grave.longitude,
      notes: grave.notes,
      panorama_url: grave.panorama_url,
      created_at: grave.created_at,
      updated_at: grave.updated_at,
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error creating grave:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to create grave record',
    });
  }
}
