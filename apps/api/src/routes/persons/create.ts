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
    // Check auth - require editor role
    if (!user || !['admin', 'editor'].includes(user?.role)) {
      throw new ApiError('UNAUTHORIZED', 'Only editors can create persons', {
        required_role: 'editor',
      });
    }

    // Validate body
    const body = createPersonSchema.parse(request.body);

    // Verify branch exists if provided
    if (body.branch_id) {
      const branch = await prisma.branches.findUnique({
        where: { id: body.branch_id },
      });
      if (!branch) {
        throw new ApiError('NOT_FOUND', 404, 'Branch not found', { branch_id: body.branch_id });
      }
    }

    // Create person
    const person = await prisma.persons.create({
      data: {
        ...body,
        created_by: user?.id,
      },
    });

    const response = personResponseSchema.parse({
      ...person,
      religion: body.religion,
      marital_status: body.marital_status,
      notes: body.notes,
      relationship_notes: body.relationship_notes,
    });

    reply.status(201).send(response);
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      throw new ApiError('VALIDATION_ERROR', 400, 'Invalid request body', { details: error });
    }
    throw error;
  }
}
