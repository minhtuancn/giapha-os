#!/usr/bin/env bash
# =============================================================================
# restore.sh — Restore Gia Pha OS PostgreSQL database from a backup
#
# Usage:
#   ./scripts/restore.sh <backup-file.dump>
#
# Reads DATABASE_URL from .env.local or .env in the project root.
# Restores using pg_restore with --clean --if-exists to replace existing data.
# Prompts for confirmation before proceeding.
# =============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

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
# Validate arguments
# ---------------------------------------------------------------------------
if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <backup-file.dump>" >&2
  echo "" >&2
  echo "Example:" >&2
  echo "  $0 ./backups/backup-2026-03-29-143000.dump" >&2
  exit 1
fi

BACKUP_FILE="$1"

if [[ ! -f "$BACKUP_FILE" ]]; then
  echo "ERROR: Backup file not found: $BACKUP_FILE" >&2
  exit 1
fi

# ---------------------------------------------------------------------------
# Confirm restore
# ---------------------------------------------------------------------------
BACKUP_SIZE="$(du -h "$BACKUP_FILE" | cut -f1)"
echo "=== Gia Pha OS Database Restore ==="
echo ""
echo "  Backup file: $BACKUP_FILE"
echo "  File size:   $BACKUP_SIZE"
echo ""
echo "WARNING: This will DROP and recreate existing tables/data in the target database."
echo ""
read -rp "Are you sure you want to restore? (y/N): " confirm

if [[ "${confirm,,}" != "y" ]]; then
  echo "Restore cancelled."
  exit 0
fi

# ---------------------------------------------------------------------------
# Restore
# ---------------------------------------------------------------------------
load_database_url

echo ""
echo "Restoring from: $(basename "$BACKUP_FILE")"
echo "This may take a while depending on database size..."

if pg_restore --format=custom --clean --if-exists --no-owner --no-acl -d "$DATABASE_URL" "$BACKUP_FILE"; then
  echo ""
  echo "=== Restore completed successfully ==="
else
  echo ""
  echo "ERROR: pg_restore failed. The database may be in an inconsistent state." >&2
  echo "Check the error output above for details." >&2
  exit 1
fi
