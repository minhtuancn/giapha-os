import { FastifyReply, FastifyRequest } from "fastify";
import { ApiError, ErrorCodes } from "../../errors.js";
import { findUserById, userResponse } from "../../utils/local-auth.js";

export async function getCurrentUser(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();
  } catch {
    throw new ApiError(ErrorCodes.UNAUTHORIZED, 401, "Invalid or missing authentication token");
  }
  const userId = typeof request.user === "object" && request.user !== null && "sub" in request.user
    ? String(request.user.sub)
    : null;
  if (!userId) throw new ApiError(ErrorCodes.TOKEN_INVALID, 401, "Invalid authentication token");

  const user = await findUserById(userId);
  if (!user || !user.is_active || user.account_status !== "active") {
    throw new ApiError(ErrorCodes.UNAUTHORIZED, 401, "User account is not active");
  }

  return reply.send({ success: true, data: userResponse(user) });
}
