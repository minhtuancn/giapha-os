import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';
import { updateGraveSchema } from '../../validation/graves.js';


export async function updateGrave(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (editor+)
    if (!['admin', 'editor'].includes(user.role)) {
      throw new ApiError('FORBIDDEN', 403, 'You do not have permission to update grave records');
    }

    const { id } = request.params as { id: string };

    // Verify grave exists (single-family app, no family_id filter)
    const existingGrave = await prisma.graveRecord.findUnique({
      where: { id },
    });

    if (!existingGrave) {
      throw new ApiError('NOT_FOUND', 404, 'Grave record not found');
    }

    // Validate request body
    const body = updateGraveSchema.parse(request.body);

    // Update grave record
    const grave = await prisma.graveRecord.update({
      where: { id },
      data: {
        ...(body.cemetery_name !== undefined && { cemetery_name: body.cemetery_name || null }),
        ...(body.cemetery_address !== undefined && { cemetery_address: body.cemetery_address || null }),
        ...(body.gps_lat !== undefined && { gps_lat: body.gps_lat ?? null }),
        ...(body.gps_lng !== undefined && { gps_lng: body.gps_lng ?? null }),
        ...(body.epitaph !== undefined && { epitaph: body.epitaph ?? null }),
        ...(body.cause_of_death !== undefined && { cause_of_death: body.cause_of_death || null }),
        ...(body.burial_type !== undefined && { burial_type: body.burial_type || null }),
        ...(body.grave_status !== undefined && { grave_status: body.grave_status }),
        ...(body.remains_status !== undefined && { remains_status: body.remains_status }),
        ...(body.panorama_url !== undefined && { panorama_url: body.panorama_url || null }),
      },
    });

    reply.send({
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
    console.error('Error updating grave:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to update grave record',
    });
  }
}
