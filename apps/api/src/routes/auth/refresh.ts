import { FastifyReply, FastifyRequest } from "fastify";
import { ApiError, ErrorCodes } from "../../errors";
import { refreshSchema } from "../../utils/validation";
import {
  findUserById,
  findUserForRefreshToken,
  issueTokens,
  revokeStoredRefreshToken,
  userResponse,
} from "../../utils/local-auth";

export async function refresh(request: FastifyRequest, reply: FastifyReply) {
  const { refreshToken } = refreshSchema.parse(request.body);
  const stored = await findUserForRefreshToken(refreshToken);
  if (!stored) throw new ApiError(ErrorCodes.TOKEN_INVALID, 401, "Invalid refresh token");

  const user = await findUserById(stored.user_id);
  if (!user || !user.is_active || user.account_status !== "active") {
    throw new ApiError(ErrorCodes.UNAUTHORIZED, 401, "User account is not active");
  }

  const revoked = await revokeStoredRefreshToken(stored.id);
  if (!revoked) throw new ApiError(ErrorCodes.TOKEN_INVALID, 401, "Invalid refresh token");

  return reply.send({
    success: true,
    data: { user: userResponse(user), ...(await issueTokens(reply, user, request)) },
  });
}
