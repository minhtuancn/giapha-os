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

case "${JOB}" in
  health-check)
    # Health check: verify liveness and readiness probes
    LIVE=$(wget -q -O - "${SITE_URL}/api/health/live" 2>&1)
    LIVE_CODE=$?
    READY=$(wget -q -O - "${SITE_URL}/api/health/ready" 2>&1)
    READY_CODE=$?

    if [ $LIVE_CODE -eq 0 ] && echo "$LIVE" | grep -q '"alive"' ; then
      echo "[$(date '+%Y-%m-%d %H:%M:%S')] health-check LIVE: OK"
    else
      echo "[$(date '+%Y-%m-%d %H:%M:%S')] health-check LIVE: FAILED (${LIVE})" >&2
    fi

    if [ $READY_CODE -eq 0 ] && echo "$READY" | grep -q '"ready"' ; then
      echo "[$(date '+%Y-%m-%d %H:%M:%S')] health-check READY: OK"
    else
      echo "[$(date '+%Y-%m-%d %H:%M:%S')] health-check READY: FAILED (${READY})" >&2
    fi
    ;;
  *)
    RESPONSE=$(wget -q -O - \
      --header="Authorization: Bearer ${CRON_SECRET}" \
      "${SITE_URL}/api/cron/${JOB}" 2>&1)

    EXIT_CODE=$?

    if [ $EXIT_CODE -eq 0 ]; then
      echo "[$(date '+%Y-%m-%d %H:%M:%S')] ${JOB} OK: ${RESPONSE}"
    else
      echo "[$(date '+%Y-%m-%d %H:%M:%S')] ${JOB} FAILED (exit ${EXIT_CODE}): ${RESPONSE}" >&2
    fi
    ;;
esac
