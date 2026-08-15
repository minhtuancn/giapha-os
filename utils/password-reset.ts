export function getResetUrl(token: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.API_URL;
  if (!baseUrl && process.env.NODE_ENV === "production") {
    throw new Error("NEXT_PUBLIC_SITE_URL or API_URL is required in production");
  }
  const resolvedBaseUrl = baseUrl || "http://localhost:3000";
  return `${resolvedBaseUrl.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function buildResetEmailHtml(resetUrl: string): string {
  return `<!doctype html>
<html lang="vi">
<body style="font-family:Arial,sans-serif;background:#f5f5f4;padding:32px;color:#292524">
  <main style="max-width:560px;margin:auto;background:#fff;padding:32px;border-radius:12px">
    <h1 style="color:#0f766e">Đặt lại mật khẩu</h1>
    <p>Nhấn nút bên dưới để đặt lại mật khẩu Gia Phả OS. Liên kết hết hạn sau 1 giờ và chỉ dùng được một lần.</p>
    <p><a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:#0d9488;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">Đặt lại mật khẩu</a></p>
    <p style="color:#78716c;font-size:13px">Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>
  </main>
</body>
</html>`;
}
