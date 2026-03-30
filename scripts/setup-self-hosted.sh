#!/bin/bash
# =============================================================================
# Gia Pha OS — Self-hosted setup script
# Chạy một lần để cài đặt môi trường self-hosted
#
# Yêu cầu: Docker + Docker Compose đã cài sẵn
# Usage: bash scripts/setup-self-hosted.sh
# =============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
ENV_FILE="$PROJECT_DIR/.env"

echo "=============================================="
echo "  Gia Pha OS — Self-hosted Setup"
echo "=============================================="

# ---------------------------------------------------------------------------
# 1. Copy .env nếu chưa có
# ---------------------------------------------------------------------------
if [ ! -f "$ENV_FILE" ]; then
  if [ -f "$PROJECT_DIR/.env.local" ]; then
    cp "$PROJECT_DIR/.env.local" "$ENV_FILE"
    echo "✓ Đã copy .env.local → .env"
  else
    cp "$PROJECT_DIR/.env.example" "$ENV_FILE"
    echo "⚠ Đã copy .env.example → .env"
    echo "  → Hãy chỉnh sửa .env trước khi tiếp tục:"
    echo "     nano $ENV_FILE"
    echo ""
    echo "  Các biến bắt buộc:"
    echo "     NEXT_PUBLIC_SUPABASE_URL"
    echo "     NEXT_PUBLIC_SUPABASE_ANON_KEY"
    echo "     SUPABASE_SERVICE_ROLE_KEY"
    echo "     NEXT_PUBLIC_SITE_URL=https://giapha.go7s.net"
    echo "     CRON_SECRET=<random-string>"
    exit 1
  fi
else
  echo "✓ .env đã tồn tại"
fi

# Kiểm tra các biến bắt buộc
source "$ENV_FILE" 2>/dev/null || true

MISSING=""
[ -z "$NEXT_PUBLIC_SUPABASE_URL" ]     && MISSING="$MISSING NEXT_PUBLIC_SUPABASE_URL"
[ -z "$NEXT_PUBLIC_SUPABASE_ANON_KEY" ] && MISSING="$MISSING NEXT_PUBLIC_SUPABASE_ANON_KEY"
[ -z "$SUPABASE_SERVICE_ROLE_KEY" ]    && MISSING="$MISSING SUPABASE_SERVICE_ROLE_KEY"
[ -z "$NEXT_PUBLIC_SITE_URL" ]         && MISSING="$MISSING NEXT_PUBLIC_SITE_URL"

if [ -n "$MISSING" ]; then
  echo "✗ Thiếu biến môi trường bắt buộc:$MISSING"
  echo "  → Chỉnh sửa $ENV_FILE rồi chạy lại script này."
  exit 1
fi

echo "✓ Biến môi trường OK"

# ---------------------------------------------------------------------------
# 2. Kiểm tra Docker
# ---------------------------------------------------------------------------
if ! command -v docker &>/dev/null; then
  echo "✗ Docker chưa được cài. Xem: https://docs.docker.com/engine/install/"
  exit 1
fi

if ! docker compose version &>/dev/null; then
  echo "✗ Docker Compose (v2) chưa được cài."
  exit 1
fi

echo "✓ Docker $(docker --version | awk '{print $3}' | tr -d ',')"
echo "✓ Docker Compose $(docker compose version --short)"

# ---------------------------------------------------------------------------
# 3. Build image
# ---------------------------------------------------------------------------
echo ""
echo "→ Building Docker image (lần đầu mất ~5 phút)..."
cd "$PROJECT_DIR"

docker compose build \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL" \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY="$NEXT_PUBLIC_SUPABASE_ANON_KEY" \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY="${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY:-}" \
  --build-arg NEXT_PUBLIC_SITE_URL="$NEXT_PUBLIC_SITE_URL" \
  --build-arg NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-}" \
  app

echo "✓ Build hoàn thành"

# ---------------------------------------------------------------------------
# 4. Khởi động services
# ---------------------------------------------------------------------------
echo ""
echo "→ Khởi động Caddy + App + Cron..."
docker compose up -d caddy app cron

echo ""
echo "→ Đợi app sẵn sàng..."
sleep 5

# Health check
for i in $(seq 1 12); do
  if docker compose exec -T app curl -sf http://localhost:3000/ >/dev/null 2>&1; then
    echo "✓ App đang chạy!"
    break
  fi
  echo "  Đang chờ... (${i}/12)"
  sleep 5
done

# ---------------------------------------------------------------------------
# 5. Hiển thị kết quả
# ---------------------------------------------------------------------------
echo ""
echo "=============================================="
echo "  ✅ Setup hoàn thành!"
echo "=============================================="
echo ""
echo "  🌐 URL:  $NEXT_PUBLIC_SITE_URL"
echo "  📊 Logs: docker compose logs -f app"
echo "  🔄 Update: bash scripts/deploy.sh"
echo ""
echo "  Cron jobs (tự động):"
echo "    07:00 → /api/cron/reminders"
echo "    02:00 → /api/cron/purge-families"
echo ""
docker compose ps
