import type { FastifyReply, FastifyRequest } from "fastify";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../lib/prisma.js";
import { comparePassword, hashPassword } from "./password.js";

const ACCESS_TOKEN_SECONDS = 15 * 60;
const REFRESH_TOKEN_DAYS = 30;

// 256 random bits need no slow hash, and a plain one can be looked up. Same as
// lib/auth/refresh-tokens.ts, so both services accept each other's tokens.
const hashRefreshToken = (token: string) => createHash("sha256").update(token).digest("hex");

export type LocalAuthUser = {
  id: string;
  email: string;
  role: string;
  is_active: boolean;
  account_status: string | null;
  created_at: Date;
};

export function userResponse(user: LocalAuthUser) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    createdAt: user.created_at.toISOString(),
  };
}

export async function issueTokens(
  reply: FastifyReply,
  user: LocalAuthUser,
  request?: FastifyRequest,
) {
  const accessToken = await reply.jwtSign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      is_active: user.is_active,
      account_status: user.account_status,
    },
    { expiresIn: ACCESS_TOKEN_SECONDS },
  );
  const refreshToken = randomBytes(32).toString("hex");
  const refreshTokenHash = hashRefreshToken(refreshToken);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_DAYS);

  await prisma.$transaction([
    prisma.refreshToken.create({
      data: {
        user_id: user.id,
        token_hash: refreshTokenHash,
        ip_address: request?.ip,
        user_agent: request?.headers["user-agent"],
        expires_at: expiresAt,
      },
    }),
    prisma.authSession.create({
      data: {
        user_id: user.id,
        refresh_token_hash: refreshTokenHash,
        device_name: request?.headers["user-agent"],
        ip_address: request?.ip,
        last_active_at: new Date(),
        expires_at: expiresAt,
      },
    }),
  ]);

  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_in: ACCESS_TOKEN_SECONDS,
    token_type: "Bearer" as const,
    user_id: user.id,
    user_role: user.role,
  };
}

export async function findUserById(id: string): Promise<LocalAuthUser | null> {
  const user = await prisma.authUser.findUnique({ where: { id } });
  if (!user) return null;
  const profile = await prisma.profile.findUnique({ where: { id: user.id } });
  if (!profile) return null;
  return {
    id: user.id,
    email: user.email,
    role: profile.role,
    is_active: profile.is_active,
    account_status: profile.account_status,
    created_at: user.created_at,
  };
}

export async function findUser(email: string): Promise<LocalAuthUser | null> {
  const user = await prisma.authUser.findUnique({ where: { email } });
  return user ? findUserById(user.id) : null;
}

export async function verifyPassword(email: string, password: string) {
  const user = await prisma.authUser.findUnique({ where: { email } });
  if (!user || !(await comparePassword(password, user.password_hash))) return null;
  return findUserById(user.id);
}

export async function revokeRefreshToken(token: string): Promise<boolean> {
  const stored = await findUserForRefreshToken(token);
  if (!stored) return false;

  await prisma.$transaction([
    prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revoked_at: new Date() },
    }),
    prisma.authSession.deleteMany({
      where: { user_id: stored.user_id, refresh_token_hash: stored.token_hash },
    }),
  ]);
  return true;
}

export async function findUserForRefreshToken(token: string) {
  return prisma.refreshToken.findFirst({
    where: { token_hash: hashRefreshToken(token), revoked_at: null, expires_at: { gt: new Date() } },
    select: { id: true, user_id: true, token_hash: true },
  });
}

export async function revokeStoredRefreshToken(id: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const stored = await tx.refreshToken.findUnique({
      where: { id },
      select: { user_id: true, token_hash: true },
    });
    if (!stored) return false;

    const revoked = await tx.refreshToken.updateMany({
      where: { id, revoked_at: null },
      data: { revoked_at: new Date() },
    });
    if (revoked.count !== 1) return false;

    await tx.authSession.deleteMany({
      where: { user_id: stored.user_id, refresh_token_hash: stored.token_hash },
    });
    return true;
  });
}

export { hashPassword, comparePassword };
