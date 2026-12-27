import { FastifyReply, FastifyRequest } from "fastify";
import { createHash } from "node:crypto";
import { ApiError, ErrorCodes } from "../../errors.js";
import { resetPasswordSchema } from "../../utils/validation.js";
import { prisma } from "../../lib/prisma.js";
import { hashPassword } from "../../utils/local-auth.js";

export async function resetPassword(request: FastifyRequest, reply: FastifyReply) {
  const { token, password } = resetPasswordSchema.parse(request.body);
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const now = new Date();

  const result = await prisma.$transaction(async (tx) => {
    const stored = await tx.passwordResetToken.findFirst({
      where: { token_hash: tokenHash, used_at: null, expires_at: { gt: now } },
      select: { id: true, user_id: true },
    });
    if (!stored) return null;

    const consumed = await tx.passwordResetToken.updateMany({
      where: { id: stored.id, used_at: null, expires_at: { gt: now } },
      data: { used_at: now },
    });
    if (consumed.count !== 1) return null;

    await tx.authUser.update({
      where: { id: stored.user_id },
      data: { password_hash: await hashPassword(password) },
    });
    await tx.authSession.deleteMany({ where: { user_id: stored.user_id } });
    await tx.refreshToken.updateMany({
      where: { user_id: stored.user_id, revoked_at: null },
      data: { revoked_at: now },
    });
    return stored.user_id;
  });

  if (!result) {
    throw new ApiError(ErrorCodes.TOKEN_INVALID, 401, "Invalid or expired password reset token");
  }

  return reply.send({ success: true, data: { message: "Password reset successfully" } });
}
