#!/usr/bin/env bash
# Restores a backup made by the "backup" container of docker-compose.coolify.yml.
# Run it on the Coolify server. It replaces the whole database and every upload.
#
#   restore-coolify.sh SERVICE_ID            list the backups
#   restore-coolify.sh SERVICE_ID BACKUP_ID  restore one, e.g. 20261227_191700
#
# It backs up the current data first. A damaged backup or a failed database
# restore leaves the current data as it was.
set -euo pipefail

ID=${1:?usage: restore-coolify.sh SERVICE_ID [BACKUP_ID]}
in_backup() { docker exec "backup-$ID" sh -euc "$@"; }

if [ $# -lt 2 ]; then
  in_backup 'cd /backup && ls -lh db-*.dump files-*.tgz'
  exit
fi
AT=$2
[[ "$AT" =~ ^[0-9]{8}_[0-9]{6}$ ]] || { echo "Not a backup id: $AT" >&2; exit 1; }

in_backup 'pg_restore -f /tmp/restore.sql "/backup/db-$0.dump" && gzip -t "/backup/files-$0.tgz"' "$AT"

# A copy outside the rotation, so that the safety backup below cannot delete it.
in_backup 'cp "/backup/files-$0.tgz" /backup/restoring.tgz' "$AT"

read -rp "Replace all data of $ID with backup $AT? Type the backup id to continue: " ANSWER
if [ "$ANSWER" != "$AT" ]; then
  in_backup 'rm -f /backup/restoring.tgz /tmp/restore.sql'
  echo "Nothing changed"
  exit 1
fi

files() { docker run --rm --volumes-from "backup-$ID" -v "${ID}_minio-data:/live" postgres:16-alpine sh -euc "$1"; }
finish() {
  files 'rm -rf /live/.restore /backup/restoring.tgz' || true
  in_backup 'rm -f /tmp/restore.sql' || true
  docker start "minio-$ID" "app-$ID" >/dev/null
}
trap finish EXIT

docker stop "app-$ID" >/dev/null
echo "Backing up the current data..."
in_backup 'sh /run.sh'
docker stop "minio-$ID" >/dev/null

files 'rm -rf /live/.restore && mkdir /live/.restore && tar -C /live/.restore -xzf /backup/restoring.tgz'
in_backup 'psql -q -v ON_ERROR_STOP=1 --single-transaction -c "DROP SCHEMA public CASCADE" -c "CREATE SCHEMA public" -f /tmp/restore.sql' >/dev/null
files 'cd /live
  find . -mindepth 1 -maxdepth 1 ! -name .restore -exec rm -rf {} +
  find .restore -mindepth 1 -maxdepth 1 -exec mv {} . \;'
echo "Restored $AT. The app is starting; check /api/health/ready"
