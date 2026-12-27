#!/usr/bin/env bash
# Restores what backup.sh wrote. OVERWRITES the target.
#
#   scripts/restore.sh --compose DIR BACKUP   the docker compose deployment in DIR
#   scripts/restore.sh BACKUP                 servers reachable from here, through .env
#
# BACKUP is a db-*.dump file, a minio-* directory, or a directory holding both
# db/ and minio/ (their newest entries are used).
#
#   --db-only | --minio-only   one half only
#   --yes                      do not ask
#   --dry-run                  say what would happen
set -euo pipefail

COMPOSE_DIR=""
COMPOSE=()
BUCKETS=(avatars photos documents gallery grave-photos)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
DB_ONLY=false
MINIO_ONLY=false
AUTO_YES=false
DRY_RUN=false
BACKUP_PATH=""
BACKUP_TYPE=""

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
      --yes) AUTO_YES=true; shift ;;
      --dry-run) DRY_RUN=true; shift ;;
      --compose) COMPOSE_DIR="$(cd "${2:?missing compose directory}" && pwd)"; COMPOSE=(docker compose --project-directory "$COMPOSE_DIR"); shift 2 ;;
      -h|--help) grep '^#' "$0" | cut -c4-; exit 0 ;;
      -*) fail "Unknown option: $1" ;;
      *) BACKUP_PATH="$1"; shift; break ;;
    esac
  done
  [[ -n "$BACKUP_PATH" ]] || fail "Usage: $0 <backup-path> [--db-only|--minio-only] [--yes] [--dry-run]"
  [[ $# -eq 0 ]] || fail "Unexpected argument: $1"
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
  [[ "${AUTH_PROVIDER:-local}" == local && "${DB_PROVIDER:-prisma}" == prisma ]] || fail 'This restore script supports self-hosted Docker mode only'
}

validate_backup() {
  [[ -e "$BACKUP_PATH" ]] || fail "Backup path not found: $BACKUP_PATH"
  if [[ -f "$BACKUP_PATH" && "$BACKUP_PATH" == *.dump ]]; then
    BACKUP_TYPE=db
  elif [[ -d "$BACKUP_PATH" && -f "$BACKUP_PATH/MANIFEST.txt" ]]; then
    BACKUP_TYPE=minio
  elif [[ -d "$BACKUP_PATH" && -d "$BACKUP_PATH/db" && -d "$BACKUP_PATH/minio" ]]; then
    BACKUP_TYPE=full
  else
    fail 'Backup path must be a .dump file, a minio snapshot directory, or a release directory containing db/ and minio/'
  fi
}

confirm_restore() {
  [[ "$AUTO_YES" == true || "$DRY_RUN" == true ]] && return
  printf 'Restore %s backup from %s. This overwrites target data. Continue? (y/N): ' "$BACKUP_TYPE" "$BACKUP_PATH"
  read -r answer
  [[ "${answer,,}" == y ]] || exit 0
}

latest_snapshot() {
  find "$1" -mindepth 1 -maxdepth 1 -type d -name 'minio-*' -printf '%T@ %p\n' | sort -n | tail -1 | cut -d' ' -f2-
}

latest_dump() {
  find "$1" -mindepth 1 -maxdepth 1 -type f -name '*.dump' -printf '%T@ %p\n' | sort -n | tail -1 | cut -d' ' -f2-
}

restore_database() {
  local dump_file
  if [[ "$BACKUP_TYPE" == db ]]; then dump_file="$BACKUP_PATH"; else dump_file="$(latest_dump "$BACKUP_PATH/db")"; fi
  [[ -n "$dump_file" && -f "$dump_file" ]] || fail 'No database dump found'
  if [[ "$DRY_RUN" == true ]]; then printf 'DRY RUN: pg_restore %q\n' "$dump_file"; return; fi
  # One transaction: a failure leaves the current data as it was.
  local restore=(pg_restore --format=custom --clean --if-exists --no-owner --no-acl --single-transaction)
  if [[ -n "$COMPOSE_DIR" ]]; then
    "${COMPOSE[@]}" exec -T postgres "${restore[@]}" -U "${POSTGRES_USER:-giapha}" -d "${POSTGRES_DB:-giapha_os}" < "$dump_file"
  else
    [[ -n "${DATABASE_URL:-}" ]] || fail 'DATABASE_URL is required for database restore'
    "${restore[@]}" -d "$DATABASE_URL" "$dump_file"
  fi
}

require_storage_config() {
  command -v mc >/dev/null 2>&1 || fail 'mc (MinIO Client) is required for storage restore'
  [[ -n "${MINIO_ENDPOINT:-}" ]] || fail 'MINIO_ENDPOINT is required for storage restore'
  [[ -n "${MINIO_ACCESS_KEY:-}" ]] || fail 'MINIO_ACCESS_KEY is required for storage restore'
  [[ -n "${MINIO_SECRET_KEY:-}" ]] || fail 'MINIO_SECRET_KEY is required for storage restore'
}

restore_minio() {
  local snapshot
  if [[ "$BACKUP_TYPE" == minio ]]; then snapshot="$BACKUP_PATH"; else snapshot="$(latest_snapshot "$BACKUP_PATH/minio")"; fi
  [[ -n "$snapshot" && -f "$snapshot/MANIFEST.txt" ]] || fail 'No valid MinIO snapshot found'
  for bucket in "${BUCKETS[@]}"; do
    # Backups made before 2.10.0 have no gallery or grave photos.
    [[ -d "$snapshot/$bucket" || "$bucket" == gallery || "$bucket" == grave-photos ]] || fail "Snapshot is missing required bucket: $bucket"
  done
  [[ -n "$COMPOSE_DIR" ]] || require_storage_config
  if [[ "$DRY_RUN" == true ]]; then printf 'DRY RUN: restore MinIO snapshot %s\n' "$snapshot"; return; fi
  if [[ -n "$COMPOSE_DIR" ]]; then
    snapshot="$(cd "$snapshot" && pwd)"
    for bucket in "${BUCKETS[@]}"; do
      [[ -d "$snapshot/$bucket" ]] || continue
      compose_mc "$snapshot" "mc mirror --quiet --overwrite /backup/$bucket local/$bucket" >/dev/null
    done
    return
  fi
  local alias_name=giapha-restore
  mc alias set "$alias_name" "$MINIO_ENDPOINT" "$MINIO_ACCESS_KEY" "$MINIO_SECRET_KEY" --api S3v4 >/dev/null
  for bucket in "${BUCKETS[@]}"; do [[ ! -d "$snapshot/$bucket" ]] || mc mirror "$snapshot/$bucket" "$alias_name/$bucket" --quiet --overwrite; done
}

main() {
  parse_args "$@"
  load_env
  validate_backup
  confirm_restore
  [[ "$MINIO_ONLY" == true || "$BACKUP_TYPE" == minio ]] || restore_database
  [[ "$DB_ONLY" == true || "$BACKUP_TYPE" == db ]] || restore_minio
  [[ "$DRY_RUN" == true ]] && printf 'Dry-run complete\n' || printf 'Restore complete\n'
}

main "$@"
