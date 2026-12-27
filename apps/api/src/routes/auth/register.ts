import { FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../../lib/prisma.js";
import { ApiError, ErrorCodes } from "../../errors.js";
import { registerSchema } from "../../utils/validation.js";
import { hashPassword, issueTokens, userResponse } from "../../utils/local-auth.js";
import { validatePasswordStrength } from "../../utils/password.js";
import { rateLimiters } from "../../middleware/rateLimit.js";

export async function register(request: FastifyRequest, reply: FastifyReply) {
  const limit = rateLimiters.register(request.ip);
  if (!limit.allowed) {
    throw new ApiError(ErrorCodes.RATE_LIMIT_EXCEEDED, 429, "Too many registration attempts");
  }

  const input = registerSchema.parse(request.body);
  const passwordCheck = validatePasswordStrength(input.password);
  if (!passwordCheck.valid) {
    throw new ApiError(ErrorCodes.WEAK_PASSWORD, 400, passwordCheck.errors.join('; '));
  }
  const email = input.email.toLowerCase().trim();

  if (await prisma.authUser.findUnique({ where: { email } })) {
    throw new ApiError(ErrorCodes.USER_EXISTS, 409, "Email already registered");
  }

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.authUser.create({
      data: { email, password_hash: await hashPassword(input.password) },
    });
    await tx.profile.create({
      data: {
        id: created.id,
        role: "member",
        is_active: true,
        account_status: "active",
      },
    });
    return created;
  });
  const localUser = {
    id: user.id,
    email: user.email,
    role: "member",
    is_active: true,
    account_status: "active",
    created_at: user.created_at,
  };

  return reply.status(201).send({
    success: true,
    data: { user: userResponse(localUser), ...(await issueTokens(reply, localUser, request)) },
  });
}
