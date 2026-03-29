#!/usr/bin/env bash
# =============================================================================
# backup.sh — Backup Gia Pha OS PostgreSQL database (Supabase)
#
# Usage:
#   ./scripts/backup.sh
#
# Reads DATABASE_URL from .env.local or .env in the project root.
# Creates compressed custom-format dumps in ./backups/.
# Retains the last 7 backups and deletes older ones.
# Optionally uploads to S3 if AWS_S3_BUCKET is set.
# =============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKUPS_DIR="$PROJECT_ROOT/backups"
MAX_BACKUPS=7

# ---------------------------------------------------------------------------
# Read DATABASE_URL from environment files
# ---------------------------------------------------------------------------
load_database_url() {
  local env_file=""

  if [[ -f "$PROJECT_ROOT/.env.local" ]]; then
    env_file="$PROJECT_ROOT/.env.local"
  elif [[ -f "$PROJECT_ROOT/.env" ]]; then
    env_file="$PROJECT_ROOT/.env"
  else
    echo "ERROR: No .env.local or .env file found in $PROJECT_ROOT" >&2
    exit 1
  fi

  DATABASE_URL="$(grep -E '^DATABASE_URL=' "$env_file" | sed 's/^DATABASE_URL=//' | sed 's/^["'"'"']//;s/["'"'"']$//')"

  if [[ -z "${DATABASE_URL:-}" ]]; then
    echo "ERROR: DATABASE_URL not found in $env_file" >&2
    exit 1
  fi

  echo "Using DATABASE_URL from $env_file"
}

# ---------------------------------------------------------------------------
# Create backup
# ---------------------------------------------------------------------------
create_backup() {
  mkdir -p "$BACKUPS_DIR"

  local timestamp
  timestamp="$(date +%Y-%m-%d-%H%M%S)"
  local filename="backup-${timestamp}.dump"
  local filepath="$BACKUPS_DIR/$filename"

  echo "Starting backup: $filename"

  if pg_dump --format=custom --no-owner --no-acl "$DATABASE_URL" > "$filepath"; then
    local size
    size="$(du -h "$filepath" | cut -f1)"
    echo "Backup created successfully: $filepath ($size)"
  else
    echo "ERROR: pg_dump failed" >&2
    rm -f "$filepath"
    exit 1
  fi

  # Optional S3 upload
  upload_to_s3 "$filepath" "$filename"

  # Prune old backups
  prune_old_backups
}

# ---------------------------------------------------------------------------
# Upload to S3 (optional)
# ---------------------------------------------------------------------------
upload_to_s3() {
  local filepath="$1"
  local filename="$2"

  if [[ -z "${AWS_S3_BUCKET:-}" ]]; then
    return 0
  fi

  if ! command -v aws &>/dev/null; then
    echo "WARNING: AWS_S3_BUCKET is set but 'aws' CLI not found. Skipping S3 upload." >&2
    return 0
  fi

  local s3_path="s3://${AWS_S3_BUCKET}/backups/${filename}"
  echo "Uploading to $s3_path ..."

  if aws s3 cp "$filepath" "$s3_path"; then
    echo "S3 upload successful: $s3_path"
  else
    echo "WARNING: S3 upload failed. Local backup is still available." >&2
  fi
}

# ---------------------------------------------------------------------------
# Prune old backups — keep only the most recent MAX_BACKUPS
# ---------------------------------------------------------------------------
prune_old_backups() {
  local count
  count="$(find "$BACKUPS_DIR" -maxdepth 1 -name 'backup-*.dump' -type f | wc -l)"

  if (( count > MAX_BACKUPS )); then
    local to_delete=$(( count - MAX_BACKUPS ))
    echo "Pruning $to_delete old backup(s) (keeping last $MAX_BACKUPS)..."

    find "$BACKUPS_DIR" -maxdepth 1 -name 'backup-*.dump' -type f -printf '%T@ %p\n' \
      | sort -n \
      | head -n "$to_delete" \
      | awk '{print $2}' \
      | while read -r file; do
          echo "  Deleting: $(basename "$file")"
          rm -f "$file"
        done
  fi
}

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
echo "=== Gia Pha OS Database Backup ==="
load_database_url
create_backup
echo "=== Backup complete ==="
