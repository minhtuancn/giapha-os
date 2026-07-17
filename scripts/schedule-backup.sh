#!/usr/bin/env bash
# =============================================================================
# schedule-backup.sh — Cron wrapper for automated backups
#
# Installs a crontab entry that runs backup.sh on a schedule.
#
# Usage:
#   ./scripts/schedule-backup.sh install   [--daily|--weekly|--hourly]
#   ./scripts/schedule-backup.sh remove
#   ./scripts/schedule-backup.sh status
#
# Default schedule: daily at 03:00 AM (low-traffic window)
# Backups stored in ./backups with 30-day retention (see backup.sh)
#
# Requires: crontab, backup.sh
# =============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_SCRIPT="$SCRIPT_DIR/backup.sh"
CRON_COMMENT="# GIA_PHA_OS_BACKUP_CRON"
LOG_FILE="$SCRIPT_DIR/../backups/backup.log"

# ---------------------------------------------------------------------------
# Check prerequisites
# ---------------------------------------------------------------------------
check_prereqs() {
  if [[ ! -x "$BACKUP_SCRIPT" ]]; then
    echo "ERROR: backup.sh not found or not executable: $BACKUP_SCRIPT" >&2
    exit 1
  fi

  if ! command -v crontab &>/dev/null; then
    echo "ERROR: 'crontab' command not found" >&2
    exit 1
  fi
}

# ---------------------------------------------------------------------------
# Build cron schedule
# ---------------------------------------------------------------------------
get_schedule() {
  local mode="${1:-daily}"

  case "$mode" in
    hourly)  echo "0 * * * *" ;;
    daily)   echo "0 3 * * *" ;;
    weekly)  echo "0 3 * * 0" ;;
    *)
      echo "ERROR: Unknown schedule mode: $mode" >&2
      echo "Supported: hourly, daily, weekly" >&2
      exit 1
      ;;
  esac
}

# ---------------------------------------------------------------------------
# Install cron job
# ---------------------------------------------------------------------------
install_cron() {
  local mode="${1:-daily}"
  local schedule
  schedule="$(get_schedule "$mode")"

  # Remove existing entry first
  remove_cron

  # Add new cron entry
  local cron_line="$schedule $BACKUP_SCRIPT --quiet >> $LOG_FILE 2>&1 $CRON_COMMENT"

  (crontab -l 2>/dev/null || true; echo "$cron_line") | crontab -

  echo "✅ Installed backup cron job:"
  echo "   Schedule: $schedule ($mode)"
  echo "   Command:  $BACKUP_SCRIPT --quiet"
  echo "   Log:      $LOG_FILE"
  echo ""
  echo "To view:   ./scripts/schedule-backup.sh status"
  echo "To remove: ./scripts/schedule-backup.sh remove"
}

# ---------------------------------------------------------------------------
# Remove cron job
# ---------------------------------------------------------------------------
remove_cron() {
  crontab -l 2>/dev/null | grep -v "$CRON_COMMENT" | grep -v "^#" | crontab - 2>/dev/null || true
  echo "✅ Removed existing backup cron job (if any)"
}

# ---------------------------------------------------------------------------
# Show status
# ---------------------------------------------------------------------------
show_status() {
  echo "=== Gia Phả OS Backup Cron Status ==="
  echo ""
  local entries
  entries="$(crontab -l 2>/dev/null | grep "$CRON_COMMENT" || true)"

  if [[ -z "$entries" ]]; then
    echo "❌ No backup cron job installed"
    echo ""
    echo "Install with: ./scripts/schedule-backup.sh install --daily"
  else
    echo "✅ Backup cron job active:"
    echo "$entries" | sed "s/$CRON_COMMENT//"
    echo ""
    echo "Next runs (approximate):"
    echo "  - Check with: crontab -l"
  fi

  echo ""
  echo "=== Recent backup log (last 10 lines) ==="
  if [[ -f "$LOG_FILE" ]]; then
    tail -n 10 "$LOG_FILE"
  else
    echo "  (no log file yet)"
  fi
}

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
main() {
  check_prereqs

  case "${1:-status}" in
    install)
      install_cron "${2:-daily}"
      ;;
    remove)
      remove_cron
      ;;
    status)
      show_status
      ;;
    -h|--help)
      grep '^#' "$0" | cut -c4-
      ;;
    *)
      echo "ERROR: Unknown command: ${1:-}" >&2
      echo "Usage: $0 {install|remove|status}" >&2
      exit 1
      ;;
  esac
}

main "$@"
