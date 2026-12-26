import { FastifyReply, FastifyRequest } from "fastify";
import { ApiError } from "../../errors.js";
import { logoutSchema } from "../../utils/validation.js";
import { findUserForRefreshToken, revokeRefreshToken } from "../../utils/local-auth.js";

export async function logout(request: FastifyRequest, reply: FastifyReply) {
  const { refreshToken } = logoutSchema.parse(request.body ?? {});
  const stored = await findUserForRefreshToken(refreshToken);

  if (!stored) {
    throw new ApiError("UNAUTHORIZED", 401, "Invalid authentication token");
  }

  await revokeRefreshToken(refreshToken);
  return reply.send({ success: true, data: { success: true } });
}
