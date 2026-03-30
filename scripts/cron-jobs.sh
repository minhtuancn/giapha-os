#!/bin/sh
# =============================================================================
# Gia Pha OS — Cron job caller
# Called by Docker cron service or system crontab
# Usage: sh cron-jobs.sh <job-name>
# =============================================================================

JOB="${1:-reminders}"
SITE_URL="${SITE_URL:-https://giapha.go7s.net}"
CRON_SECRET="${CRON_SECRET:-}"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Running cron job: ${JOB}"

RESPONSE=$(wget -q -O - \
  --header="Authorization: Bearer ${CRON_SECRET}" \
  "${SITE_URL}/api/cron/${JOB}" 2>&1)

EXIT_CODE=$?

if [ $EXIT_CODE -eq 0 ]; then
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] ${JOB} OK: ${RESPONSE}"
else
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] ${JOB} FAILED (exit ${EXIT_CODE}): ${RESPONSE}" >&2
fi
