#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKUPS_DIR="$PROJECT_ROOT/backups"
MAX_BACKUPS=10
MAX_DAYS=30
DB_ONLY=false
MINIO_ONLY=false
QUIET=false
DEPLOYMENT_MODE=""

log() { [[ "$QUIET" == false ]] && printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"; }
fail() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

parse_args() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --db-only) DB_ONLY=true; shift ;;
      --minio-only) MINIO_ONLY=true; shift ;;
      --retention-days) MAX_DAYS="${2:?missing retention days}"; shift 2 ;;
      --retention-count) MAX_BACKUPS="${2:?missing retention count}"; shift 2 ;;
      --output-dir) BACKUPS_DIR="${2:?missing output directory}"; shift 2 ;;
      --quiet) QUIET=true; shift ;;
      -h|--help) grep '^#' "$0" | cut -c4-; exit 0 ;;
      *) fail "Unknown option: $1" ;;
    esac
  done
  [[ "$MAX_DAYS" =~ ^[0-9]+$ && "$MAX_BACKUPS" =~ ^[0-9]+$ ]] || fail 'Retention values must be non-negative integers'
  [[ "$DB_ONLY" == false || "$MINIO_ONLY" == false ]] || fail '--db-only and --minio-only cannot be combined'
}

load_env() {
  local env_file="$PROJECT_ROOT/.env"
  [[ -f "$env_file" ]] || env_file="$PROJECT_ROOT/.env.local"
  [[ -f "$env_file" ]] || fail "No .env or .env.local file found in $PROJECT_ROOT"
  set -a
  source "$env_file"
  set +a
  [[ "${AUTH_PROVIDER:-}" == local && "${DB_PROVIDER:-}" == prisma ]] || fail 'This backup script supports self-hosted Docker mode only'
  DEPLOYMENT_MODE=self-hosted
}

require_storage_config() {
  command -v mc >/dev/null 2>&1 || fail "mc (MinIO Client) is required for storage backup"
  [[ -n "${MINIO_ENDPOINT:-}" ]] || fail 'MINIO_ENDPOINT is required for storage backup'
  [[ -n "${MINIO_ACCESS_KEY:-}" ]] || fail 'MINIO_ACCESS_KEY is required for storage backup'
  [[ -n "${MINIO_SECRET_KEY:-}" ]] || fail 'MINIO_SECRET_KEY is required for storage backup'
}

backup_database() {
  [[ -n "${DATABASE_URL:-}" ]] || fail 'DATABASE_URL is required for database backup'
  mkdir -p "$BACKUPS_DIR/db"
  local snapshot="$BACKUPS_DIR/db/db-$BACKUP_ID.dump"
  pg_dump --format=custom --no-owner --no-acl --compress=9 "$DATABASE_URL" > "$snapshot" || { rm -f "$snapshot"; fail 'pg_dump failed'; }
  printf '%s\n' "$snapshot" >> "$BACKUPS_DIR/.last_backup_manifest"
  log "Database backup created: $snapshot"
}

backup_minio() {
  require_storage_config
  mkdir -p "$BACKUPS_DIR/minio"
  local snapshot="$BACKUPS_DIR/minio/minio-$BACKUP_ID"
  local alias_name=giapha-backup
  mkdir -p "$snapshot"
  mc alias set "$alias_name" "$MINIO_ENDPOINT" "$MINIO_ACCESS_KEY" "$MINIO_SECRET_KEY" --api S3v4 >/dev/null
  for bucket in avatars photos documents; do
    mc ls "$alias_name/$bucket" >/dev/null || fail "Required MinIO bucket is unavailable: $bucket"
    mc mirror "$alias_name/$bucket" "$snapshot/$bucket" --quiet
  done
  find "$snapshot" -type f -printf '%s %p\n' > "$snapshot/MANIFEST.txt"
  printf '%s\n' "$snapshot" >> "$BACKUPS_DIR/.last_backup_manifest"
  log "MinIO backup created: $snapshot"
}

prune_old_backups() {
  for dir in "$BACKUPS_DIR/db" "$BACKUPS_DIR/minio"; do
    [[ -d "$dir" ]] || continue
    mapfile -t entries < <(find "$dir" -mindepth 1 -maxdepth 1 \( -type f -name '*.dump' -o -type d -name 'minio-*' \) -printf '%T@ %p\n' | sort -n)
    local excess=$(( ${#entries[@]} - MAX_BACKUPS ))
    if (( excess > 0 )); then
      for ((i=0; i<excess; i++)); do rm -rf "${entries[i]#* }"; done
    fi
  done
  find "$BACKUPS_DIR" -mindepth 1 -maxdepth 2 \( -type f -name '*.dump' -o -type d -name 'minio-*' \) -mtime "+$MAX_DAYS" -exec rm -rf {} +
}

main() {
  parse_args "$@"
  load_env
  mkdir -p "$BACKUPS_DIR"
  BACKUP_ID="$(date +%Y-%m-%d-%H%M%S)"
  : > "$BACKUPS_DIR/.last_backup_manifest"
  [[ "$MINIO_ONLY" == true ]] || backup_database
  [[ "$DB_ONLY" == true ]] || backup_minio
  prune_old_backups
  log "Backup complete"
}

main "$@"
