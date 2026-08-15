import { createHash, randomBytes } from "node:crypto";
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createResetToken(): { token: string; tokenHash: string; expiresAt: Date } {
  const token = randomBytes(32).toString("hex");
  return {
    token,
    tokenHash: hashResetToken(token),
    expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
  };
}

export function getResetUrl(token: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.API_URL;
  if (!baseUrl && process.env.NODE_ENV === "production") {
    throw new Error("NEXT_PUBLIC_SITE_URL or API_URL is required in production");
  }
  const resolvedBaseUrl = baseUrl || "http://localhost:3000";
  return `${resolvedBaseUrl.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
}

export function buildResetEmailHtml(resetUrl: string): string {
  const escapedUrl = resetUrl.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return `<!doctype html>
<html lang="vi">
<body style="font-family:Arial,sans-serif;background:#f5f5f4;padding:32px;color:#292524">
  <main style="max-width:560px;margin:auto;background:#fff;padding:32px;border-radius:12px">
    <h1 style="color:#0f766e">Đặt lại mật khẩu</h1>
    <p>Nhấn nút bên dưới để đặt lại mật khẩu Gia Phả OS. Liên kết hết hạn sau 1 giờ và chỉ dùng được một lần.</p>
    <p><a href="${escapedUrl}" style="display:inline-block;background:#0d9488;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">Đặt lại mật khẩu</a></p>
    <p style="color:#78716c;font-size:13px">Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>
  </main>
</body>
</html>`;
}

export async function sendResetEmail(email: string, token: string): Promise<void> {
  if (!process.env.RESEND_API_KEY) return;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.RESEND_FROM_EMAIL || "Gia Phả OS <noreply@giapha.app>",
      to: [email],
      subject: "Đặt lại mật khẩu Gia Phả OS",
      html: buildResetEmailHtml(getResetUrl(token)),
    }),
  });
  if (!response.ok) {
    throw new Error(`Password reset email failed with status ${response.status}`);
  }
}
