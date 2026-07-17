#!/bin/bash
# disk-monitor.sh — Alert when disk usage exceeds threshold
# Usage: Run via cron every 10 minutes
#   */10 * * * * /home/dev/giapha-os/scripts/disk-monitor.sh >> /var/log/disk-monitor.log 2>&1

THRESHOLD=${DISK_THRESHOLD:-85}
DISK_USAGE=$(df / | awk 'NR==2 {print $5}' | tr -d '%')
HOSTNAME=$(hostname)
DATE=$(date '+%Y-%m-%d %H:%M:%S')

if [ "$DISK_USAGE" -ge "$THRESHOLD" ]; then
  echo "[$DATE] DISK WARNING: ${HOSTNAME} disk usage at ${DISK_USAGE}% (threshold: ${THRESHOLD}%)"
  
  # Docker cleanup
  if command -v docker &> /dev/null; then
    echo "[$DATE] Running docker system prune..."
    docker system prune -f --volumes 2>&1 | tail -3
    USAGE_AFTER=$(df / | awk 'NR==2 {print $5}' | tr -d '%')
    echo "[$DATE] After cleanup: ${USAGE_AFTER}%"
  fi
  
  # Alert if still over threshold
  FINAL_USAGE=$(df / | awk 'NR==2 {print $5}' | tr -d '%')
  if [ "$FINAL_USAGE" -ge "$THRESHOLD" ]; then
    echo "[$DATE] DISK CRITICAL: Still at ${FINAL_USAGE}% after cleanup. Manual intervention needed!"
  fi
else
  echo "[$DATE] OK: Disk usage at ${DISK_USAGE}%"
fi
