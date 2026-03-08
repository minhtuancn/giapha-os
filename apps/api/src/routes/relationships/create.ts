import { FastifyRequest, FastifyReply } from 'fastify';
import { createRelationshipSchema, relationshipResponseSchema } from '../../validation/relationships';
import { ApiError } from '../../errors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function createRelationship(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const user = request.user as any;
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 401, 'Only editors can create relationships');
    }

    const body = createRelationshipSchema.parse(request.body);

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User not associated with a family');
    }

    // Verify both persons exist and belong to family
    const [fromPerson, toPerson] = await Promise.all([
      prisma.person.findUnique({ where: { id: body.from_id } }),
      prisma.person.findUnique({ where: { id: body.to_id } }),
    ]);

    if (!fromPerson || !toPerson) {
      throw new ApiError('NOT_FOUND', 404, 'One or both persons not found');
    }

    if (fromPerson.family_id !== userRecord.family_id || toPerson.family_id !== userRecord.family_id) {
      throw new ApiError('FORBIDDEN', 403, 'Persons do not belong to your family');
    }

    // Verify branch exists in family
    const branch = await prisma.branch.findUnique({
      where: { id: body.branch_id },
    });

    if (!branch || branch.family_id !== userRecord.family_id) {
      throw new ApiError('NOT_FOUND', 404, 'Branch not found');
    }

    // Create relationship
    const relationship = await prisma.relationship.create({
      data: {
        from_id: body.from_id,
        to_id: body.to_id,
        relationship_type: body.relationship_type,
        branch_id: body.branch_id,
      },
    });

    const response = relationshipResponseSchema.parse(relationship);
    reply.status(201).send(response);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request body');
    }
    throw error;
  }
}
