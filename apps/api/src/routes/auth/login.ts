import { FastifyReply, FastifyRequest } from "fastify";
import { ApiError, ErrorCodes } from "../../errors.js";
import { loginSchema } from "../../utils/validation.js";
import { issueTokens, userResponse, verifyPassword } from "../../utils/local-auth.js";
import { rateLimiters } from "../../middleware/rateLimit.js";

export async function login(request: FastifyRequest, reply: FastifyReply) {
  const input = loginSchema.parse(request.body);
  const email = input.email.toLowerCase().trim();
  const user = await verifyPassword(email, input.password);

  if (!user || !user.is_active || user.account_status !== "active") {
    const limit = rateLimiters.login(`${request.ip}:${email}`);
    if (!limit.allowed) {
      throw new ApiError(ErrorCodes.RATE_LIMIT_EXCEEDED, 429, "Too many login attempts");
    }
    throw new ApiError(ErrorCodes.INVALID_CREDENTIALS, 401, "Invalid email or password");
  }

  return reply.send({
    success: true,
    data: { user: userResponse(user), ...(await issueTokens(reply, user, request)) },
  });
}
