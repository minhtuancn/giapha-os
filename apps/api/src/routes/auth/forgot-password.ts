import { FastifyReply, FastifyRequest } from "fastify";
import { ApiError, ErrorCodes } from "../../errors.js";
import { forgotPasswordSchema } from "../../utils/validation.js";
import { rateLimiters } from "../../middleware/rateLimit.js";
import { prisma } from "../../lib/prisma.js";
import { createResetToken, sendResetEmail } from "../../utils/password-reset.js";

const GENERIC_MESSAGE = "If this email exists, password reset instructions will be sent.";

export async function forgotPassword(request: FastifyRequest, reply: FastifyReply) {
  const { email: rawEmail } = forgotPasswordSchema.parse(request.body);
  const email = rawEmail.toLowerCase().trim();
  const limit = rateLimiters.passwordReset(`${request.ip}:${email}`);
  if (!limit.allowed) {
    throw new ApiError(ErrorCodes.RATE_LIMIT_EXCEEDED, 429, "Too many password reset attempts");
  }

  const user = await prisma.authUser.findUnique({ where: { email }, select: { id: true, email: true } });
  if (user) {
    const { token, tokenHash, expiresAt } = createResetToken();
    await prisma.$transaction([
      prisma.passwordResetToken.updateMany({
        where: { user_id: user.id, used_at: null },
        data: { used_at: new Date() },
      }),
      prisma.passwordResetToken.create({
        data: { user_id: user.id, token_hash: tokenHash, expires_at: expiresAt },
      }),
    ]);
    try {
      await sendResetEmail(user.email, token);
    } catch (error) {
      request.log.error({ err: error }, "Failed to send password reset email");
    }
  }

  return reply.send({ success: true, data: { message: GENERIC_MESSAGE } });
}
