import type { AuthProvider, AuthResult, AuthUser } from "./types";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { getDb } from "@/lib/db";
import { createHash, randomBytes } from "node:crypto";
import { buildResetEmailHtml, getResetUrl } from "@/utils/password-reset";

const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function generateResetToken(): { token: string; tokenHash: string; expiresAt: string } {
  const token = randomBytes(32).toString("hex");
  return {
    token,
    tokenHash: hashResetToken(token),
    expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS).toISOString(),
  };
}

async function sendResetEmail(email: string, token: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.RESEND_FROM_EMAIL || "Gia Phả OS <noreply@giapha.app>",
      to: [email],
      subject: "Đặt lại mật khẩu Gia Phả OS",
      html: buildResetEmailHtml(getResetUrl(token)),
    }),
  });
  if (!response.ok) throw new Error(`Password reset email failed with status ${response.status}`);
}

const PASSWORD_RESET_TABLE = "password_reset_tokens";

const JWT_SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || "local-dev-secret-change-in-production"
);
const ACCESS_TOKEN_EXPIRY = "7d";
const REFRESH_TOKEN_EXPIRY_DAYS = 30;
const BCRYPT_ROUNDS = 12;

export async function generateAccessToken(
  user: AuthUser,
  profileClaims?: Record<string, unknown>,
): Promise<string> {
  const claims: Record<string, unknown> = { sub: user.id, email: user.email };
  if (profileClaims) Object.assign(claims, profileClaims);
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(ACCESS_TOKEN_EXPIRY)
    .sign(JWT_SECRET_KEY);
}

async function generateRefreshToken(): Promise<string> {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export class LocalAuthProvider implements AuthProvider {
  async signIn(email: string, password: string): Promise<AuthResult> {
    const db = getDb();
    const { data: user, error } = await db
      .from("auth_users")
      .select("id, email, password_hash")
      .eq("email", email.toLowerCase().trim())
      .single();

    if (error || !user) return { error: "Invalid credentials" };

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return { error: "Invalid credentials" };

    const authUser: AuthUser = { id: user.id, email: user.email };

    // Fetch profile to embed role/is_active/account_status in JWT (middleware reads from JWT)
    let profileClaims: Record<string, unknown> | undefined;
    try {
      const { data: profile } = await db
        .from("profiles")
        .select("role, is_active, account_status")
        .eq("id", user.id)
        .single();
      if (profile) {
        profileClaims = {
          role: profile.role || "member",
          is_active: profile.is_active,
          account_status: profile.account_status,
        };
      }
    } catch {
      // Profile fetch failed — token will lack claims
    }

    const accessToken = await generateAccessToken(authUser, profileClaims);
    const refreshToken = await generateRefreshToken();
    const refreshHash = await bcrypt.hash(refreshToken, 10);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRY_DAYS);

    const ip = this.getClientIp();
    const ua = this.getUserAgent();

    await db
      .from("refresh_tokens")
      .insert({
        user_id: user.id,
        token_hash: refreshHash,
        ip_address: ip,
        user_agent: ua,
        expires_at: expiresAt.toISOString(),
      })
      .execute();

    // Create auth session for session management
    try {
      await db
        .from("auth_sessions")
        .insert({
          user_id: user.id,
          refresh_token_hash: refreshHash,
          device_name: ua,
          ip_address: ip,
          last_active_at: new Date().toISOString(),
          expires_at: expiresAt.toISOString(),
        })
        .execute();
    } catch {
      // Session table may not exist yet — non-critical
    }

    return { user: authUser, accessToken, refreshToken };
  }

  async signUp(email: string, password: string): Promise<AuthResult> {
    const db = getDb();
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const { data: user, error } = await db
      .from("auth_users")
      .insert({
        email: email.toLowerCase().trim(),
        password_hash: passwordHash,
      })
      .select("id, email")
      .single();

    if (error)
      return {
        error: error.includes("unique")
          ? "Email already registered"
          : error,
      };

    const authUser: AuthUser = { id: user.id, email: user.email };
    const accessToken = await generateAccessToken(authUser);
    const refreshToken = await generateRefreshToken();
    const refreshHash = await bcrypt.hash(refreshToken, 10);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRY_DAYS);

    await db
      .from("refresh_tokens")
      .insert({
        user_id: user.id,
        token_hash: refreshHash,
        ip_address: this.getClientIp(),
        user_agent: this.getUserAgent(),
        expires_at: expiresAt.toISOString(),
      })
      .execute();

    return { user: authUser, accessToken, refreshToken };
  }

  async signOut(token: string): Promise<void> {
    try {
      const { payload } = await jwtVerify(token, JWT_SECRET_KEY);
      if (payload.exp && payload.sub) {
        const { getRedis } = await import("@/lib/redis/client");
        const redis = getRedis();
        // Blacklist token cho tới khi nó hết hạn
        const ttl = Math.max(0, (payload.exp as number) - Math.floor(Date.now() / 1000));
        if (ttl > 0) {
          await redis.set(`bl:${payload.sub}:${token.slice(-16)}`, "1", "EX", ttl);
        }
      }
    } catch {
      // Silent fail — token không hợp lệ hoặc Redis offline
    }
  }

  private getClientIp(): string {
    return process.env["X-Forwarded-For"]?.split(",")[0]?.trim()
      || process.env["X-Real-IP"]
      || "unknown";
  }

  private getUserAgent(): string {
    return process.env["User-Agent"] || "unknown";
  }

  async getUser(
    token: string
  ): Promise<{ user: AuthUser | null; error?: string }> {
    try {
      const { payload } = await jwtVerify(token, JWT_SECRET_KEY);
      if (!payload.sub || !payload.email)
        return { user: null, error: "Invalid token" };
      return {
        user: { id: payload.sub, email: payload.email as string },
      };
    } catch {
      return { user: null, error: "Invalid or expired token" };
    }
  }

  async refreshToken(refreshToken: string): Promise<AuthResult> {
    const db = getDb();

    // Load all non-expired, non-revoked refresh tokens (limit to avoid O(n) bcrypt on large tables)
    const { data: tokens } = await db
      .from("refresh_tokens")
      .select("id, user_id, token_hash, expires_at, revoked_at")
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString())
      .limit(100)
      .execute();

    if (!tokens?.length) return { error: "Invalid refresh token" };

    for (const token of tokens) {
      if (new Date(token.expires_at) < new Date()) continue;
      const valid = await bcrypt.compare(refreshToken, token.token_hash);
      if (!valid) continue;

      // Found valid token — get user
      const { data: user } = await db
        .from("auth_users")
        .select("id, email")
        .eq("id", token.user_id)
        .single();

      if (!user) return { error: "User not found" };

      // Fetch profile to embed role in JWT (middleware reads from JWT, not DB)
      let profileClaims: Record<string, unknown> | undefined;
      try {
        const { data: profile } = await db
          .from("profiles")
          .select("role, is_active, account_status")
          .eq("id", user.id)
          .single();
        if (profile) {
          profileClaims = {
            role: profile.role || "member",
            is_active: profile.is_active,
            account_status: profile.account_status,
          };
        }
      } catch {
        // Profile fetch failed — token will lack claims
      }

      const { error: revokeError } = await db
        .from("refresh_tokens")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", token.id)
        .execute();

      if (revokeError) return { error: "Unable to refresh token" };

      // Create new token with profile claims
      const authUser: AuthUser = { id: user.id, email: user.email };
      const newAccessToken = await generateAccessToken(authUser, profileClaims);
      const newRefreshToken = await generateRefreshToken();
      const newHash = await bcrypt.hash(newRefreshToken, 10);
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRY_DAYS);

      const { error: insertError } = await db
        .from("refresh_tokens")
        .insert({
          user_id: user.id,
          token_hash: newHash,
          ip_address: this.getClientIp(),
          user_agent: this.getUserAgent(),
          expires_at: expiresAt.toISOString(),
        })
        .execute();

      if (insertError) return { error: "Unable to refresh token" };

      return {
        user: authUser,
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      };
    }

    return { error: "Invalid refresh token" };
  }

  async resetPassword(email: string): Promise<{ error?: string }> {
    const db = getDb();
    const normalizedEmail = email.toLowerCase().trim();
    const { data: user, error: userError } = await db
      .from("auth_users")
      .select("id, email")
      .eq("email", normalizedEmail)
      .single();

    if (userError || !user) return {};

    const { token, tokenHash, expiresAt } = generateResetToken();
    const { error: tokenError } = await db.transaction(async (tx) => {
      const invalidated = await tx
        .from(PASSWORD_RESET_TABLE)
        .update({ used_at: new Date().toISOString() })
        .eq("user_id", user.id)
        .eq("used_at", null)
        .execute();
      if (invalidated.error) throw new Error(invalidated.error);

      const created = await tx
        .from(PASSWORD_RESET_TABLE)
        .insert({ user_id: user.id, token_hash: tokenHash, expires_at: expiresAt })
        .execute();
      if (created.error) throw new Error(created.error);
    }).then(() => ({ error: undefined })).catch((error: unknown) => ({
      error: error instanceof Error ? error.message : "Unable to create reset token",
    }));

    if (tokenError) return { error: tokenError };

    try {
      await sendResetEmail(user.email, token);
    } catch (error) {
      console.error("Failed to send password reset email", error);
    }
    return {};
  }

  async resetPasswordWithToken(
    token: string,
    newPassword: string,
  ): Promise<{ error?: string }> {
    const db = getDb();
    const tokenHash = hashResetToken(token);
    const now = new Date().toISOString();
    const result = await db.transaction(async (tx) => {
      const { data: stored } = await tx
        .from(PASSWORD_RESET_TABLE)
        .select("id, user_id")
        .eq("token_hash", tokenHash)
        .eq("used_at", null)
        .gt("expires_at", now)
        .single();
      if (!stored) return false;

      const consumed = await tx
        .from(PASSWORD_RESET_TABLE)
        .update({ used_at: now })
        .eq("id", stored.id)
        .eq("used_at", null)
        .gt("expires_at", now)
        .execute();
      if (consumed.error || consumed.count !== 1) return false;

      const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
      const passwordUpdate = await tx
        .from("auth_users")
        .update({ password_hash: passwordHash })
        .eq("id", stored.user_id)
        .execute();
      if (passwordUpdate.error) throw new Error(passwordUpdate.error);

      const sessions = await tx.from("auth_sessions").delete().eq("user_id", stored.user_id).execute();
      if (sessions.error) throw new Error(sessions.error);
      const refreshTokens = await tx
        .from("refresh_tokens")
        .update({ revoked_at: now })
        .eq("user_id", stored.user_id)
        .execute();
      if (refreshTokens.error) throw new Error(refreshTokens.error);
      return true;
    });

    return result ? {} : { error: "Invalid or expired password reset token" };
  }

  async updatePassword(
    token: string,
    newPassword: string
  ): Promise<{ error?: string }> {
    const { user, error } = await this.getUser(token);
    if (error || !user) return { error: error || "Invalid token" };

    const db = getDb();
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    const { error: updateError } = await db
      .from("auth_users")
      .update({ password_hash: passwordHash })
      .eq("id", user.id)
      .execute();

    return { error: updateError };
  }

  async createUser(email: string, password: string): Promise<AuthResult> {
    return this.signUp(email, password);
  }

  async deleteUser(userId: string): Promise<{ error?: string }> {
    const db = getDb();
    // Sessions cascade-delete via FK
    const { error } = await db
      .from("auth_users")
      .delete()
      .eq("id", userId)
      .execute();
    return { error };
  }
}
