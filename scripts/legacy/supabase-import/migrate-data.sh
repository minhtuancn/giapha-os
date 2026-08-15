#!/bin/sh
# LEGACY-ONLY: one-time import from Supabase cloud to local PostgreSQL.
# Do not use from runtime or deployment scripts.
# =============================================================================
# Migrate database from Supabase cloud to local PostgreSQL
# Usage: bash scripts/migrate-data.sh
# Requires: pg_dump, psql, .env file with SUPABASE_DB_URL and DATABASE_URL
# =============================================================================

set -e

# Load .env
if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs)
fi

if [ -z "$SUPABASE_DB_URL" ]; then
  echo "ERROR: SUPABASE_DB_URL not set in .env"
  echo "Format: postgresql://postgres:[password]@db.[project-ref].supabase.co:5432/postgres"
  echo "Get it from: Supabase Dashboard → Settings → Database → Connection string"
  exit 1
fi

if [ -z "$DATABASE_URL" ]; then
  echo "ERROR: DATABASE_URL not set in .env"
  exit 1
fi

BACKUP_FILE="backup-$(date +%Y%m%d-%H%M%S).sql"

echo "==> Dumping from Supabase (excluding auth/storage/realtime schemas)..."
pg_dump \
  --no-owner \
  --no-acl \
  --exclude-schema=auth \
  --exclude-schema=storage \
  --exclude-schema=realtime \
  --exclude-schema=graphql_public \
  --exclude-schema=pgbouncer \
  "$SUPABASE_DB_URL" > "$BACKUP_FILE"

echo "==> Dump saved to $BACKUP_FILE ($(wc -l < "$BACKUP_FILE") lines)"
echo "==> Restoring to local PostgreSQL..."
psql "$DATABASE_URL" < "$BACKUP_FILE"

echo ""
echo "==> Migration complete!"
echo "    Backup file: $BACKUP_FILE"
echo "    Keep this file as rollback."
