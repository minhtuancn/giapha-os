import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';
import { acceptInvitationSchema } from '../../validation/invitations.js';


type AuthClaims = { sub?: string; email?: string };

export async function acceptInvitation(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { token } = request.params as { token: string };
    const body = acceptInvitationSchema.parse(request.body);
    const claims = request.user as AuthClaims;
    const userId = claims.sub;
    const userEmail = claims.email?.toLowerCase().trim();

    if (!userId || !userEmail) {
      throw new ApiError('UNAUTHORIZED', 401, 'Authentication required');
    }

    const invitation = await prisma.invitation.findUnique({
      where: { token },
      include: { branch: { select: { family_id: true } } },
    });

    if (!invitation) {
      throw new ApiError('NOT_FOUND', 404, 'Invitation not found');
    }

    if (invitation.email?.toLowerCase().trim() !== userEmail) {
      throw new ApiError('FORBIDDEN', 403, 'Invitation is assigned to a different email');
    }

    if (invitation.uses_count >= invitation.max_uses) {
      throw new ApiError('CONFLICT', 409, 'This invitation has already been fully used');
    }

    if (invitation.expires_at && new Date() > invitation.expires_at) {
      throw new ApiError('GONE', 410, 'This invitation has expired');
    }

    if (body.action === 'reject') {
      const rejected = await prisma.invitation.deleteMany({
        where: { token, uses_count: 0 },
      });
      if (rejected.count !== 1) {
        throw new ApiError('CONFLICT', 409, 'This invitation has already been used');
      }
      return reply.send({ success: true, message: 'Invitation rejected' });
    }

    const familyId = invitation.branch?.family_id;
    if (!familyId) {
      throw new ApiError('CONFLICT', 409, 'Invitation is not linked to a family');
    }

    await prisma.$transaction(async (tx) => {
      const consumed = await tx.invitation.updateMany({
        where: {
          token,
          uses_count: { lt: invitation.max_uses },
          OR: [{ expires_at: null }, { expires_at: { gt: new Date() } }],
        },
        data: { uses_count: { increment: 1 } },
      });

      if (consumed.count !== 1) {
        throw new ApiError('CONFLICT', 409, 'This invitation has already been fully used');
      }

      await tx.familyMember.upsert({
        where: { family_id_user_id: { family_id: familyId, user_id: userId } },
        create: { family_id: familyId, user_id: userId, role: invitation.role },
        update: { role: invitation.role },
      });
    });

    return reply.send({
      success: true,
      message: 'Invitation accepted',
      user_id: userId,
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({ error: error.code, message: error.message });
    }
    console.error('Error accepting invitation:', error);
    return reply.status(500).send({ error: 'INTERNAL_ERROR', message: 'Failed to process invitation' });
  }
}
