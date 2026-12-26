#!/usr/bin/env bash
# Backs up the self-hosted database and the uploaded files into backups/.
#
#   scripts/backup.sh --compose DIR   the docker compose deployment in DIR
#   scripts/backup.sh                 servers reachable from here, through .env
#
#   --db-only | --minio-only   one half only
#   --output-dir DIR           where to write (default: backups/)
#   --retention-days N         delete backups older than this (default: 30)
#   --retention-count N        keep at most this many (default: 10)
#   --quiet
#
# The files stay on this machine: copy them somewhere else as well.
set -euo pipefail

COMPOSE_DIR=""
COMPOSE=()
BUCKETS=(avatars photos documents gallery grave-photos)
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

# Runs mc in a one-off container on the compose network, with $1 mounted at /backup.
compose_mc() {
  local folder=$1
  shift
  "${COMPOSE[@]}" run --rm -T --no-deps -v "$folder:/backup" --entrypoint sh minio-init -c \
    'mc alias set local http://minio:9000 "$0" "$1" >/dev/null && '"$1" "${MINIO_ACCESS_KEY:-giapha_minio}" "$MINIO_SECRET_KEY"
}

parse_args() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --db-only) DB_ONLY=true; shift ;;
      --minio-only) MINIO_ONLY=true; shift ;;
      --retention-days) MAX_DAYS="${2:?missing retention days}"; shift 2 ;;
      --retention-count) MAX_BACKUPS="${2:?missing retention count}"; shift 2 ;;
      --output-dir) BACKUPS_DIR="${2:?missing output directory}"; shift 2 ;;
      --quiet) QUIET=true; shift ;;
      --compose) COMPOSE_DIR="$(cd "${2:?missing compose directory}" && pwd)"; COMPOSE=(docker compose --project-directory "$COMPOSE_DIR"); shift 2 ;;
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
  if [[ -n "$COMPOSE_DIR" ]]; then
    env_file="$COMPOSE_DIR/.env"
  fi
  [[ -f "$env_file" ]] || fail "No .env or .env.local file found in $PROJECT_ROOT"
  set -a
  source "$env_file"
  set +a
  [[ "${AUTH_PROVIDER:-local}" == local && "${DB_PROVIDER:-prisma}" == prisma ]] || fail 'This backup script supports self-hosted Docker mode only'
  DEPLOYMENT_MODE=self-hosted
}

require_storage_config() {
  command -v mc >/dev/null 2>&1 || fail "mc (MinIO Client) is required for storage backup"
  [[ -n "${MINIO_ENDPOINT:-}" ]] || fail 'MINIO_ENDPOINT is required for storage backup'
  [[ -n "${MINIO_ACCESS_KEY:-}" ]] || fail 'MINIO_ACCESS_KEY is required for storage backup'
  [[ -n "${MINIO_SECRET_KEY:-}" ]] || fail 'MINIO_SECRET_KEY is required for storage backup'
}

backup_database() {
  mkdir -p "$BACKUPS_DIR/db"
  local snapshot="$BACKUPS_DIR/db/db-$BACKUP_ID.dump"
  local dump=(pg_dump --format=custom --no-owner --no-acl --compress=9)
  if [[ -n "$COMPOSE_DIR" ]]; then
    dump=("${COMPOSE[@]}" exec -T postgres "${dump[@]}" -U "${POSTGRES_USER:-giapha}" "${POSTGRES_DB:-giapha_os}")
  else
    [[ -n "${DATABASE_URL:-}" ]] || fail 'DATABASE_URL is required for database backup'
    dump+=("$DATABASE_URL")
  fi
  "${dump[@]}" > "$snapshot" || { rm -f "$snapshot"; fail 'pg_dump failed'; }
  printf '%s\n' "$snapshot" >> "$BACKUPS_DIR/.last_backup_manifest"
  log "Database backup created: $snapshot"
}

backup_minio() {
  [[ -n "$COMPOSE_DIR" ]] || require_storage_config
  mkdir -p "$BACKUPS_DIR/minio"
  local snapshot="$BACKUPS_DIR/minio/minio-$BACKUP_ID"
  local alias_name=giapha-backup
  mkdir -p "$snapshot"
  if [[ -n "$COMPOSE_DIR" ]]; then
    for bucket in "${BUCKETS[@]}"; do
      # Servers set up before 2.10.0 never had this bucket.
      if [[ "$bucket" == grave-photos ]] && ! compose_mc "$snapshot" "mc ls local/$bucket" >/dev/null 2>&1; then continue; fi
      mkdir -p "$snapshot/$bucket"
      compose_mc "$snapshot" "mc mirror --quiet local/$bucket /backup/$bucket" >/dev/null || fail "Could not back up bucket: $bucket"
    done
  else
    mc alias set "$alias_name" "$MINIO_ENDPOINT" "$MINIO_ACCESS_KEY" "$MINIO_SECRET_KEY" --api S3v4 >/dev/null
    for bucket in "${BUCKETS[@]}"; do
      if [[ "$bucket" == grave-photos ]] && ! mc ls "$alias_name/$bucket" >/dev/null 2>&1; then continue; fi
      mc ls "$alias_name/$bucket" >/dev/null || fail "Required MinIO bucket is unavailable: $bucket"
      mc mirror "$alias_name/$bucket" "$snapshot/$bucket" --quiet
    done
  fi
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
