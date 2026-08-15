import { FastifyReply, FastifyRequest } from "fastify";
import { ApiError } from "../../errors";
import { logoutSchema } from "../../utils/validation";
import { findUserForRefreshToken, revokeRefreshToken } from "../../utils/local-auth";

export async function logout(request: FastifyRequest, reply: FastifyReply) {
  const { refreshToken } = logoutSchema.parse(request.body ?? {});
  const stored = await findUserForRefreshToken(refreshToken);

  if (!stored) {
    throw new ApiError("UNAUTHORIZED", 401, "Invalid authentication token");
  }

  await revokeRefreshToken(refreshToken);
  return reply.send({ success: true, data: { success: true } });
}
