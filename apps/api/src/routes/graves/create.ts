import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';
import { createGraveSchema } from '../../validation/graves.js';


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

    // Validate request body
    const body = createGraveSchema.parse(request.body);

    // Verify person exists (single-family app, no family_id check)
    const person = await prisma.person.findUnique({
      where: { id: body.person_id },
      select: { id: true },
    });

    if (!person) {
      throw new ApiError('NOT_FOUND', 404, 'Person not found');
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
        cemetery_address: body.cemetery_address || null,
        gps_lat: body.gps_lat || null,
        gps_lng: body.gps_lng || null,
        epitaph: body.epitaph || null,
        cause_of_death: body.cause_of_death || null,
        burial_type: body.burial_type || null,
        grave_status: body.grave_status || 'unknown',
        remains_status: body.remains_status || 'unknown',
        panorama_url: body.panorama_url || null,
      },
    });

    reply.status(201).send({
      id: grave.id,
      person_id: grave.person_id,
      cemetery_name: grave.cemetery_name,
      cemetery_address: grave.cemetery_address,
      gps_lat: grave.gps_lat,
      gps_lng: grave.gps_lng,
      epitaph: grave.epitaph,
      cause_of_death: grave.cause_of_death,
      burial_type: grave.burial_type,
      grave_status: grave.grave_status,
      remains_status: grave.remains_status,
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
