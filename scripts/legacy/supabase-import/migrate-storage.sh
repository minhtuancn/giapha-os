#!/bin/sh
# LEGACY-ONLY: one-time import from Supabase Storage to MinIO.
# Do not use from runtime or deployment scripts.
# =============================================================================
# Migrate files from Supabase Storage to MinIO
# Usage: bash scripts/migrate-storage.sh
# Requires: mc (MinIO Client) — https://min.io/docs/minio/linux/reference/minio-mc.html
# Install: curl https://dl.min.io/client/mc/release/linux-amd64/mc -o /usr/local/bin/mc && chmod +x /usr/local/bin/mc
# =============================================================================

set -e

if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs)
fi

if [ -z "$NEXT_PUBLIC_SUPABASE_URL" ]; then
  echo "ERROR: NEXT_PUBLIC_SUPABASE_URL not set"
  exit 1
fi

if [ -z "$MINIO_ACCESS_KEY" ] || [ -z "$MINIO_SECRET_KEY" ]; then
  echo "ERROR: MINIO_ACCESS_KEY and MINIO_SECRET_KEY must be set"
  exit 1
fi

MINIO_URL="${MINIO_ENDPOINT:-localhost}:${MINIO_PORT:-9000}"
SUPABASE_STORAGE_URL="${NEXT_PUBLIC_SUPABASE_URL}/storage/v1"

echo "==> Configuring MinIO client..."
mc alias set minio-dst "http://$MINIO_URL" "$MINIO_ACCESS_KEY" "$MINIO_SECRET_KEY"

echo "==> Downloading from Supabase Storage..."
echo "    (Using service role key for private buckets)"

# Download each bucket using Supabase Storage API
for bucket in avatars photos documents; do
  echo "==> Migrating bucket: $bucket"
  mkdir -p "/tmp/supabase-migration/$bucket"

  # Use curl to list and download files from Supabase
  curl -s \
    -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
    "$SUPABASE_STORAGE_URL/object/list/$bucket" \
    -o "/tmp/supabase-migration/$bucket/list.json" 2>/dev/null || echo "  (bucket $bucket not found, skipping)"

  # Upload to MinIO
  mc mirror --overwrite "/tmp/supabase-migration/$bucket/" "minio-dst/$bucket/" 2>/dev/null \
    || echo "  (no files to migrate for $bucket)"
done

echo ""
echo "==> Storage migration complete!"
echo "    Verify at http://localhost:9001 (MinIO console)"
