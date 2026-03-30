#!/bin/bash
# =============================================================================
# Gia Pha OS — Deploy / Update script
# Chạy để update lên version mới nhất (sau git pull)
# Usage: bash scripts/deploy.sh
# =============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
ENV_FILE="$PROJECT_DIR/.env"

echo "→ Gia Pha OS — Deploying..."

cd "$PROJECT_DIR"

[ -f "$ENV_FILE" ] && source "$ENV_FILE" 2>/dev/null || true

# Rebuild app image with latest code
docker compose build \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="${NEXT_PUBLIC_SUPABASE_URL:-}" \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY="${NEXT_PUBLIC_SUPABASE_ANON_KEY:-}" \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY="${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY:-}" \
  --build-arg NEXT_PUBLIC_SITE_URL="${NEXT_PUBLIC_SITE_URL:-https://giapha.go7s.net}" \
  --build-arg NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-}" \
  app

# Rolling restart: start new container before stopping old
docker compose up -d --no-deps caddy app cron

echo "✓ Deploy xong. Logs: docker compose logs -f app"
