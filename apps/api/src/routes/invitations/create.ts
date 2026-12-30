import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { randomBytes } from 'crypto';
import { ApiError } from '../../errors.js';
import { createInvitationSchema } from '../../validation/invitations.js';

const ROLE_LABELS: Record<string, string> = {
  admin: 'Quản trị viên',
  editor: 'Biên tập viên',
  member: 'Thành viên',
};

function buildInvitationEmail(inviteUrl: string, role: string, email: string): string {
  const roleLabel = ROLE_LABELS[role] || role;
  return `
<!DOCTYPE html>
<html lang="vi">
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background-color:#f4f4f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f7;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
          <tr>
            <td style="background-color:#1a7f64;padding:24px 32px;">
              <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:600;">Gia Tộc Số</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <p style="margin:0 0 16px;font-size:16px;color:#333333;line-height:1.5;">Xin chào,</p>
              <p style="margin:0 0 16px;font-size:16px;color:#333333;line-height:1.5;">
                Bạn được mời tham gia hệ thống quản lý gia phả <strong>Gia Tộc Số</strong> với vai trò <strong>${roleLabel}</strong>.
              </p>
              <p style="margin:0 0 24px;font-size:16px;color:#333333;line-height:1.5;">
                Nhấn nút bên dưới để chấp nhận lời mời:
              </p>
              <table cellpadding="0" cellspacing="0" style="margin:0 auto 24px;">
                <tr>
                  <td align="center" style="background-color:#1a7f64;border-radius:6px;">
                    <a href="${inviteUrl}" style="display:inline-block;padding:14px 32px;color:#ffffff;font-size:16px;font-weight:600;text-decoration:none;">
                      Chấp nhận lời mời
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 8px;font-size:13px;color:#888888;line-height:1.5;">
                Lời mời này được gửi đến <strong>${email}</strong> và sẽ hết hạn sau 7 ngày.
              </p>
              <p style="margin:0;font-size:13px;color:#888888;line-height:1.5;">
                Nếu bạn không mong đợi email này, vui lòng bỏ qua.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f9fafb;padding:16px 32px;text-align:center;">
              <p style="margin:0;font-size:12px;color:#aaaaaa;">&copy; Gia Tộc Số</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();
}

export async function createInvitation(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (admin only)
    if (user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'Only admins can create invitations');
    }

    // Validate request body
    const body = createInvitationSchema.parse(request.body);

    const branch = await prisma.branch.findUnique({
      where: { id: body.branch_id },
      select: { id: true, family_id: true },
    });
    if (!branch?.family_id) {
      throw new ApiError('NOT_FOUND', 404, 'Branch not found');
    }

    const membership = await prisma.familyMember.findUnique({
      where: { family_id_user_id: { family_id: branch.family_id, user_id: user.userId } },
    });
    if (!membership || membership.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'You do not have admin access to this family');
    }

    // Check if pending invitation already exists for this branch and email.
    const existingInvitation = await prisma.invitation.findFirst({
      where: {
        email: body.email.toLowerCase().trim(),
        branch_id: body.branch_id,
        uses_count: 0,
      },
    });

    if (existingInvitation) {
      throw new ApiError('CONFLICT', 409, 'An invitation already exists for this email');
    }

    // Generate unique token
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // Expires in 7 days

    // Create invitation (no family_id, no accepted_by; uses_count replaces is_accepted)
    const invitation = await prisma.invitation.create({
      data: {
        email: body.email.toLowerCase().trim(),
        role: body.role,
        branch_id: body.branch_id,
        token,
        invited_by: user.userId,
        max_uses: 1,
        uses_count: 0,
        expires_at: expiresAt,
      },
    });

    reply.status(201).send({
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      token: invitation.token,
      max_uses: invitation.max_uses,
      uses_count: invitation.uses_count,
      created_at: invitation.created_at,
      expires_at: invitation.expires_at,
    });

    // Send invitation email (non-blocking — don't fail the request on email errors)
    if (invitation.email && process.env.RESEND_API_KEY) {
      try {
        const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://giapha.app";
        const inviteUrl = `${appUrl}/invite/${invitation.token}`;

        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: process.env.RESEND_FROM_EMAIL || "Gia Tộc Số <noreply@giapha.app>",
            to: [invitation.email],
            subject: "Bạn được mời tham gia Gia Tộc Số",
            html: buildInvitationEmail(inviteUrl, invitation.role, invitation.email),
          }),
        });
      } catch (emailError) {
        console.error('Failed to send invitation email:', emailError);
      }
    }
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    if (error.code === 'P2002') {
      return reply.status(409).send({
        error: 'CONFLICT',
        message: 'An invitation already exists for this email',
      });
    }
    console.error('Error creating invitation:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to create invitation',
    });
  }
}
